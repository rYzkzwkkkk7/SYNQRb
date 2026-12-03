-- CRM calendar: client notes, waitlist, and safe business-side rescheduling.
create table if not exists public.business_client_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  note text not null check (length(trim(note)) between 1 and 2000),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, client_id)
);
create index if not exists business_client_notes_business_idx on public.business_client_notes(business_id, updated_at desc);
alter table public.business_client_notes enable row level security;
grant select, insert, update, delete on public.business_client_notes to authenticated;
drop policy if exists business_client_notes_read on public.business_client_notes;
create policy business_client_notes_read on public.business_client_notes for select to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage'));
drop policy if exists business_client_notes_manage on public.business_client_notes;
create policy business_client_notes_manage on public.business_client_notes for all to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage'))
with check ((exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage')) and created_by=(select auth.uid()));

create table if not exists public.booking_waitlist (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  client_id uuid not null references public.profiles(id) on delete cascade,
  requested_date date not null,
  client_name text,
  client_phone text,
  status text not null default 'waiting' check (status in ('waiting','contacted','booked','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists booking_waitlist_business_status_idx on public.booking_waitlist(business_id,status,requested_date);
create unique index if not exists booking_waitlist_active_client_idx
  on public.booking_waitlist(business_id,service_id,coalesce(employee_id,'00000000-0000-0000-0000-000000000000'::uuid),client_id,requested_date)
  where status='waiting';
alter table public.booking_waitlist enable row level security;
grant select, insert on public.booking_waitlist to authenticated;
grant update(status) on public.booking_waitlist to authenticated;
drop policy if exists booking_waitlist_client_insert on public.booking_waitlist;
create policy booking_waitlist_client_insert on public.booking_waitlist for insert to authenticated
with check (client_id=(select auth.uid()) and requested_date >= current_date and status='waiting'
  and exists(select 1 from public.businesses b where b.id=business_id and b.status='approved')
  and exists(select 1 from public.services s where s.id=service_id and s.business_id=booking_waitlist.business_id and s.is_active)
  and (employee_id is null or exists(select 1 from public.employees e join public.employee_services es on es.employee_id=e.id where e.id=booking_waitlist.employee_id and e.business_id=booking_waitlist.business_id and e.is_active and es.service_id=booking_waitlist.service_id)));
drop policy if exists booking_waitlist_business_read on public.booking_waitlist;
create policy booking_waitlist_business_read on public.booking_waitlist for select to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage'));
drop policy if exists booking_waitlist_business_manage on public.booking_waitlist;
create policy booking_waitlist_business_manage on public.booking_waitlist for update to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage'))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'schedule.manage'));



create or replace function public.set_crm_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $crm$
begin
  new.updated_at := now();
  return new;
end;
$crm$;
drop trigger if exists business_client_notes_updated_at on public.business_client_notes;
create trigger business_client_notes_updated_at before update on public.business_client_notes
for each row execute function public.set_crm_updated_at();
drop trigger if exists booking_waitlist_updated_at on public.booking_waitlist;
create trigger booking_waitlist_updated_at before update on public.booking_waitlist
for each row execute function public.set_crm_updated_at();
revoke execute on function public.set_crm_updated_at() from public,anon,authenticated;

create or replace function public.booking_waitlist_snapshot()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $waitlist$
begin
  select p.full_name,p.phone into new.client_name,new.client_phone
  from public.profiles p where p.id=new.client_id;
  return new;
end;
$waitlist$;
drop trigger if exists booking_waitlist_snapshot_t on public.booking_waitlist;
create trigger booking_waitlist_snapshot_t before insert on public.booking_waitlist
for each row execute function public.booking_waitlist_snapshot();
revoke execute on function public.booking_waitlist_snapshot() from public,anon,authenticated;

-- Allow the business owner and SYNCORE schedule managers to reschedule bookings.
create or replace function public.chk_booking_time()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  svc public.services;
  emp public.employees;
  biz public.businesses;
  v_client_name text;
  v_client_phone text;
  v_local_start timestamp;
  v_local_end timestamp;
  v_business_open time;
  v_business_close time;
  v_employee_open time;
  v_employee_close time;
  v_open time;
  v_close time;
  v_break_start time;
  v_break_end time;
  v_day integer;
  can_manage boolean;
  v_repeat_booking boolean;
begin
  if tg_op='UPDATE' then
    if auth.uid()=old.client_id then
      if new.id is distinct from old.id
         or new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.employee_id is distinct from old.employee_id
         or new.client_id is distinct from old.client_id
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min
         or new.svc_name is distinct from old.svc_name
         or new.emp_name is distinct from old.emp_name
         or new.client_name is distinct from old.client_name
         or new.client_phone is distinct from old.client_phone
         or new.created_at is distinct from old.created_at then
        raise exception 'Клиент может менять только время или статус своей записи';
      end if;
    else
      can_manage := public.is_member(old.business_id) or public.is_admin()
        or public.syncore_has_permission(old.business_id,'schedule.manage');
      if not can_manage then raise exception 'Нет доступа к этой записи'; end if;
      if new.id is distinct from old.id
         or new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.employee_id is distinct from old.employee_id
         or new.client_id is distinct from old.client_id
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min
         or new.svc_name is distinct from old.svc_name
         or new.emp_name is distinct from old.emp_name
         or new.client_name is distinct from old.client_name
         or new.client_phone is distinct from old.client_phone
         or new.created_at is distinct from old.created_at then
        raise exception 'Нельзя менять состав и стоимость существующей записи';
      end if;
    end if;
    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
       and new.status is not distinct from old.status then
      return new;
    end if;
    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
       and new.status not in ('pending','confirmed') then
      return new;
    end if;
  else
    v_repeat_booking := coalesce(current_setting('app.syncore_repeat_booking',true),'')='true';
    if auth.uid() is null then
      raise exception 'Запись можно создать только из авторизованной сессии';
    end if;
    if new.client_id is distinct from auth.uid() then
      if not v_repeat_booking or not (exists(select 1 from public.businesses b where b.id=new.business_id and b.owner_id=auth.uid()) or public.syncore_has_permission(new.business_id,'schedule.manage')) then
        raise exception 'Запись можно создать только от своего аккаунта или через разрешённое действие SYNCORE';
      end if;
    end if;
    new.created_at := now();
  end if;

  if new.starts_at < now() - interval '10 minutes' then
    raise exception 'Нельзя записаться на прошедшее время';
  end if;

  select * into biz from public.businesses where id=new.business_id;
  if not found or biz.status is distinct from 'approved' then
    raise exception 'Запись доступна только в опубликованный бизнес';
  end if;

  v_local_start := new.starts_at at time zone coalesce(biz.timezone,'Europe/Moscow');
  v_local_end := new.ends_at at time zone coalesce(biz.timezone,'Europe/Moscow');
  if v_local_start::date <> v_local_end::date then
    raise exception 'Запись должна полностью помещаться в один рабочий день';
  end if;

  v_day := extract(dow from v_local_start)::integer;
  if not (v_day = any(coalesce(biz.days,array[1,2,3,4,5,6]))) then
    raise exception 'Бизнес не работает в выбранный день';
  end if;

  select * into svc from public.services
  where id=new.service_id and business_id=new.business_id and is_active=true;
  if not found then raise exception 'Услуга не найдена или больше недоступна'; end if;

  if new.duration_min is distinct from svc.duration_min
     or new.price_rub is distinct from svc.price_rub
     or new.ends_at is distinct from new.starts_at+make_interval(mins=>svc.duration_min) then
    raise exception 'Услуга изменилась. Обновите страницу и выберите время заново';
  end if;

  if new.employee_id is not null then
    select * into emp from public.employees
    where id=new.employee_id and business_id=new.business_id and is_active=true;
    if not found then raise exception 'Выбранный специалист недоступен'; end if;
    if not exists(select 1 from public.employee_services where employee_id=new.employee_id and service_id=new.service_id) then
      raise exception 'Специалист не оказывает выбранную услугу';
    end if;
    new.emp_name := emp.name;
  else
    new.emp_name := null;
  end if;

  v_business_open := coalesce(nullif(biz.open_time,''),'09:00')::time;
  v_business_close := coalesce(nullif(biz.close_time,''),'18:00')::time;
  v_employee_open := coalesce(nullif(emp.open_time,''),v_business_open::text)::time;
  v_employee_close := coalesce(nullif(emp.close_time,''),v_business_close::text)::time;
  v_open := greatest(v_business_open,v_employee_open);
  v_close := least(v_business_close,v_employee_close);

  if v_close<=v_open then raise exception 'У выбранного специалиста нет рабочего интервала в расписании бизнеса'; end if;
  if v_local_start::time<v_open or v_local_end::time>v_close then
    raise exception 'Выбранное время находится вне рабочего расписания бизнеса или специалиста';
  end if;

  if (biz.break_start is null)<>(biz.break_end is null) then
    raise exception 'В расписании бизнеса некорректно указан перерыв';
  end if;
  if biz.break_start is not null and biz.break_end is not null then
    v_break_start:=biz.break_start::time;
    v_break_end:=biz.break_end::time;
    if v_break_end<=v_break_start then raise exception 'В расписании бизнеса некорректно указан перерыв'; end if;
    if v_local_start::time<v_break_end and v_local_end::time>v_break_start then
      raise exception 'Выбранное время пересекается с перерывом бизнеса';
    end if;
  end if;

  select full_name,phone into v_client_name,v_client_phone from public.profiles where id=new.client_id;
  if not found then raise exception 'Профиль клиента не найден'; end if;
  new.svc_name:=svc.name;
  new.client_name:=coalesce(v_client_name,'Клиент');
  new.client_phone:=v_client_phone;

  if new.status in ('pending','confirmed') then
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));
    if exists(
      select 1 from public.bookings bk
      where bk.business_id=new.business_id
        and bk.id is distinct from new.id
        and bk.status in ('pending','confirmed')
        and bk.starts_at<new.ends_at
        and bk.ends_at>new.starts_at
        and (new.employee_id is null or bk.employee_id is null or bk.employee_id=new.employee_id)
    ) then
      raise exception using errcode='23P01',message='Это время уже занято. Выберите другое.';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.chk_booking_time() from public,anon,authenticated;
drop policy if exists bk_upd on public.bookings;
create policy bk_upd on public.bookings for update to authenticated
using (((client_id=(select auth.uid())) and status=any(array['pending','confirmed']))
  or is_member(business_id) or public.syncore_has_permission(business_id,'schedule.manage'))
with check (((client_id=(select auth.uid())) and status=any(array['pending','cancelled']))
  or is_member(business_id) or public.syncore_has_permission(business_id,'schedule.manage'));
revoke execute on function public.chk_booking_time() from public,anon,authenticated;
