-- SYNCORE calendar and client CRM.
-- All changes are additive; this migration is applied only after explicit release approval.

create table if not exists public.syncore_client_profiles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  notes text not null default '',
  tags text[] not null default '{}'::text[],
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint syncore_client_profiles_business_client_key unique (business_id,client_id),
  constraint syncore_client_profiles_notes_length check (char_length(notes)<=3000),
  constraint syncore_client_profiles_tags_count check (coalesce(array_length(tags,1),0)<=10)
);

create index if not exists bookings_business_client_starts_idx
  on public.bookings(business_id,client_id,starts_at desc);

alter table public.syncore_client_profiles enable row level security;
revoke all on table public.syncore_client_profiles from anon,authenticated;
grant select,insert,update,delete on table public.syncore_client_profiles to authenticated;

drop policy if exists syncore_client_profiles_select on public.syncore_client_profiles;
create policy syncore_client_profiles_select
  on public.syncore_client_profiles for select to authenticated
  using (public.syncore_has_permission(business_id,'clients.view'));

drop policy if exists syncore_client_profiles_insert on public.syncore_client_profiles;
create policy syncore_client_profiles_insert
  on public.syncore_client_profiles for insert to authenticated
  with check (public.syncore_has_permission(business_id,'clients.manage'));

drop policy if exists syncore_client_profiles_update on public.syncore_client_profiles;
create policy syncore_client_profiles_update
  on public.syncore_client_profiles for update to authenticated
  using (public.syncore_has_permission(business_id,'clients.manage'))
  with check (public.syncore_has_permission(business_id,'clients.manage'));

drop policy if exists syncore_client_profiles_delete on public.syncore_client_profiles;
create policy syncore_client_profiles_delete
  on public.syncore_client_profiles for delete to authenticated
  using (public.syncore_has_permission(business_id,'clients.manage'));

create or replace function public.syncore_set_client_profile_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.bookings b
    where b.business_id=new.business_id and b.client_id=new.client_id
  ) then
    raise exception 'Client must have at least one booking in this business' using errcode='23514';
  end if;
  if tg_op='UPDATE' then
    if new.business_id is distinct from old.business_id or new.client_id is distinct from old.client_id then
      raise exception 'Business and client links cannot be changed' using errcode='23514';
    end if;
    new.created_by:=old.created_by;
  else
    new.created_by:=auth.uid();
  end if;
  new.updated_by:=auth.uid();
  new.updated_at:=now();
  return new;
end;
$$;

drop trigger if exists syncore_client_profile_audit on public.syncore_client_profiles;
create trigger syncore_client_profile_audit
  before insert or update on public.syncore_client_profiles
  for each row execute function public.syncore_set_client_profile_audit();

create or replace function public.syncore_client_directory(
  p_business_id uuid,
  p_search text default null,
  p_limit integer default 100,
  p_offset integer default 0
)
returns table(
  client_id uuid,
  client_name text,
  client_phone text,
  bookings_count bigint,
  completed_visits bigint,
  total_spent_rub numeric,
  last_visit_at timestamptz,
  upcoming_bookings_count bigint,
  notes text,
  tags text[],
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text:=nullif(btrim(coalesce(p_search,'')),'');
begin
  if auth.uid() is null or not public.syncore_has_permission(p_business_id,'clients.view') then
    raise exception 'Clients directory access denied' using errcode='42501';
  end if;
  return query
  with rollup as (
    select
      b.client_id,
      count(*) filter (where b.status not in ('cancelled','rejected'))::bigint as bookings_count,
      count(*) filter (where b.status='done')::bigint as completed_visits,
      coalesce(sum(b.price_rub) filter (where b.status='done'),0)::numeric as total_spent_rub,
      max(b.starts_at) filter (where b.status='done') as last_visit_at,
      count(*) filter (where b.status in ('pending','confirmed') and b.starts_at>=now())::bigint as upcoming_bookings_count
    from public.bookings b
    where b.business_id=p_business_id and b.client_id is not null
    group by b.client_id
  ),
  latest as (
    select distinct on (b.client_id)
      b.client_id,b.client_name,b.client_phone
    from public.bookings b
    where b.business_id=p_business_id and b.client_id is not null
    order by b.client_id,b.created_at desc,b.starts_at desc
  )
  select
    r.client_id,
    coalesce(l.client_name,'Клиент'),
    coalesce(l.client_phone,''),
    r.bookings_count,
    r.completed_visits,
    r.total_spent_rub,
    r.last_visit_at,
    r.upcoming_bookings_count,
    coalesce(cp.notes,''),
    coalesce(cp.tags,'{}'::text[]),
    cp.updated_at
  from rollup r
  left join latest l on l.client_id=r.client_id
  left join public.syncore_client_profiles cp on cp.business_id=p_business_id and cp.client_id=r.client_id
  where v_search is null
     or coalesce(l.client_name,'') ilike '%'||v_search||'%'
     or coalesce(l.client_phone,'') ilike '%'||v_search||'%'
  order by r.last_visit_at desc nulls last,coalesce(l.client_name,'Клиент')
  limit greatest(1,least(coalesce(p_limit,100),100))
  offset greatest(0,coalesce(p_offset,0));
end;
$$;

create or replace function public.syncore_client_history(
  p_business_id uuid,
  p_client_id uuid,
  p_limit integer default 50
)
returns table(
  booking_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  service_name text,
  employee_name text,
  price_rub numeric,
  duration_min integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.syncore_has_permission(p_business_id,'clients.view') then
    raise exception 'Client history access denied' using errcode='42501';
  end if;
  return query
    select b.id,b.starts_at,b.ends_at,b.status,b.svc_name,b.emp_name,b.price_rub,b.duration_min
    from public.bookings b
    where b.business_id=p_business_id and b.client_id=p_client_id
    order by b.starts_at desc
    limit greatest(1,least(coalesce(p_limit,50),50));
end;
$$;

revoke all on function public.syncore_client_directory(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.syncore_client_directory(uuid,text,integer,integer) to authenticated;
revoke all on function public.syncore_client_history(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.syncore_client_history(uuid,uuid,integer) to authenticated;

comment on function public.syncore_client_directory(uuid,text,integer,integer)
  is 'Business-scoped CRM directory. Requires clients.view and returns only clients with bookings in the requested business.';
comment on function public.syncore_client_history(uuid,uuid,integer)
  is 'Business-scoped CRM visit history. Requires clients.view and never returns client contact details.';

-- Managers receive CRM permissions on new invitations. Existing member permissions are not expanded.
create or replace function public.syncore_create_invite(
  p_business_id uuid,
  p_email text,
  p_role text,
  p_employee_id uuid default null,
  p_permissions text[] default null
)
returns table(invite_id uuid,invite_token text,expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token uuid:=gen_random_uuid();
  v_permissions text[];
  v_email text:=lower(trim(coalesce(p_email,'')));
  v_id uuid;
  v_expires timestamptz:=now()+interval '7 days';
begin
  if auth.uid() is null or not public.syncore_is_owner(p_business_id) then
    raise exception 'Only the business owner can create SYNCORE invitations' using errcode='42501';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode='22023';
  end if;
  if p_role not in ('manager','accountant','scheduler','specialist') then
    raise exception 'Unsupported SYNCORE role' using errcode='22023';
  end if;
  if p_role='specialist' and p_employee_id is null then
    raise exception 'Choose an employee profile to attach the specialist account to' using errcode='22023';
  end if;
  if p_employee_id is not null and not exists (
    select 1 from public.employees e where e.id=p_employee_id and e.business_id=p_business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode='22023';
  end if;
  if p_role='specialist' and not exists (
    select 1 from public.employees e where e.id=p_employee_id and e.business_id=p_business_id and e.is_active
  ) then
    raise exception 'Specialist employee profile must be active' using errcode='22023';
  end if;
  v_permissions:=case p_role
    when 'manager' then array['business.view','team.view','team.manage','schedule.view','schedule.manage','clients.view','clients.manage','finance.view','finance.manage','payroll.view','payroll.manage','tasks.view','tasks.manage','inventory.view','inventory.manage','analytics.view','settings.manage']
    when 'accountant' then array['business.view','finance.view','finance.manage','payroll.view','payroll.manage','analytics.view']
    when 'scheduler' then array['business.view','team.view','schedule.view','schedule.manage','tasks.view']
    else array['business.view','team.view','schedule.view','tasks.view']
  end;
  if p_permissions is not null then v_permissions:=p_permissions; end if;
  delete from public.syncore_invites
    where business_id=p_business_id and email=v_email and accepted_at is null;
  insert into public.syncore_invites(business_id,email,role,employee_id,permissions,token_hash,created_by,expires_at)
  values(p_business_id,v_email,p_role,p_employee_id,v_permissions,md5(v_token::text),auth.uid(),v_expires)
  returning id into v_id;
  return query select v_id,v_token::text,v_expires;
end;
$$;

-- Business members with schedule.manage may update appointment time/employee.
-- Specialists are limited to bookings attached to their own employee profile.
drop policy if exists bk_sel on public.bookings;
drop policy if exists syncore_bookings_read on public.bookings;
create policy bk_sel on public.bookings
  for select to authenticated
  using (
    client_id=auth.uid()
    or public.is_admin()
    or (
      public.is_member(business_id)
      and (
        public.syncore_is_owner(business_id)
        or not exists (
          select 1 from public.syncore_members sm
          where sm.business_id=bookings.business_id and sm.user_id=auth.uid()
            and sm.status='active' and sm.role='specialist'
        )
      )
    )
    or (
      public.syncore_has_permission(business_id,'schedule.view')
      and (
        not exists (
          select 1 from public.syncore_members sm
          where sm.business_id=bookings.business_id and sm.user_id=auth.uid()
            and sm.status='active' and sm.role='specialist'
        )
        or employee_id=(
          select sm.employee_id from public.syncore_members sm
          where sm.business_id=bookings.business_id and sm.user_id=auth.uid()
            and sm.status='active' and sm.role='specialist'
          limit 1
        )
      )
    )
  );

drop policy if exists bk_upd on public.bookings;
create policy bk_upd on public.bookings
  for update to authenticated
  using (
    (client_id=auth.uid() and status in ('pending','confirmed'))
    or public.is_admin()
    or (
      public.is_member(business_id)
      and (
        public.syncore_is_owner(business_id)
        or not exists (
          select 1 from public.syncore_members sm
          where sm.business_id=bookings.business_id and sm.user_id=auth.uid()
            and sm.status='active' and sm.role='specialist'
        )
      )
    )
    or public.syncore_has_permission(business_id,'schedule.manage')
  )
  with check (
    (client_id=auth.uid() and status in ('pending','cancelled'))
    or public.is_admin()
    or (
      public.is_member(business_id)
      and (
        public.syncore_is_owner(business_id)
        or not exists (
          select 1 from public.syncore_members sm
          where sm.business_id=bookings.business_id and sm.user_id=auth.uid()
            and sm.status='active' and sm.role='specialist'
        )
      )
    )
    or public.syncore_has_permission(business_id,'schedule.manage')
  );

CREATE OR REPLACE FUNCTION public.chk_booking_time()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
begin
  if tg_op = 'UPDATE' then
    if auth.uid() = old.client_id then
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
    elsif public.syncore_has_permission(old.business_id,'schedule.manage') then
      if new.id is distinct from old.id
         or new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.client_id is distinct from old.client_id
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min
         or new.svc_name is distinct from old.svc_name
         or new.client_name is distinct from old.client_name
         or new.client_phone is distinct from old.client_phone
         or new.created_at is distinct from old.created_at then
        raise exception 'Управляющий может менять только расписание и статус записи';
      end if;
      if (new.starts_at is distinct from old.starts_at
          or new.ends_at is distinct from old.ends_at
          or new.employee_id is distinct from old.employee_id)
         and old.status not in ('pending','confirmed') then
        raise exception 'Переносить можно только ожидающие или подтверждённые записи';
      end if;
    elsif public.is_member(old.business_id) or public.is_admin() then
      if new.id is distinct from old.id
         or new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.employee_id is distinct from old.employee_id
         or new.client_id is distinct from old.client_id
         or new.starts_at is distinct from old.starts_at
         or new.ends_at is distinct from old.ends_at
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min
         or new.svc_name is distinct from old.svc_name
         or new.emp_name is distinct from old.emp_name
         or new.client_name is distinct from old.client_name
         or new.client_phone is distinct from old.client_phone
         or new.created_at is distinct from old.created_at then
        raise exception 'Сотрудник может менять только статус записи';
      end if;
    else
      raise exception 'Нет доступа к этой записи';
    end if;

    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
       and new.employee_id is not distinct from old.employee_id
       and old.status in ('pending','confirmed')
       and new.status in ('pending','confirmed') then
      perform pg_advisory_xact_lock(hashtext(new.business_id::text));
      if exists (
        select 1 from public.bookings bk
        where bk.business_id = new.business_id
          and bk.id is distinct from new.id
          and bk.status in ('pending','confirmed')
          and bk.starts_at < new.ends_at
          and bk.ends_at > new.starts_at
          and (
            new.employee_id is null
            or bk.employee_id is null
            or bk.employee_id = new.employee_id
          )
      ) then
        raise exception using errcode='23P01', message='Это время уже занято. Выберите другое.';
      end if;
      return new;
    end if;

    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
       and new.employee_id is not distinct from old.employee_id
       and new.status is not distinct from old.status then
      return new;
    end if;
    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
       and new.employee_id is not distinct from old.employee_id
       and new.status not in ('pending','confirmed') then
      return new;
    end if;
  else
    if auth.uid() is null or new.client_id is distinct from auth.uid() then
      raise exception 'Запись можно создать только от своего аккаунта';
    end if;
    new.created_at := now();
  end if;

  if new.starts_at < now() - interval '10 minutes' then
    raise exception 'Нельзя записаться на прошедшее время';
  end if;

  select * into biz from public.businesses where id = new.business_id;
  if not found or biz.status is distinct from 'approved' then
    raise exception 'Запись доступна только в опубликованный бизнес';
  end if;

  v_local_start := new.starts_at at time zone coalesce(biz.timezone,'Europe/Moscow');
  v_local_end := new.ends_at at time zone coalesce(biz.timezone,'Europe/Moscow');
  if v_local_start::date <> v_local_end::date then
    raise exception 'Запись должна полностью помещаться в один рабочий день';
  end if;

  v_day := extract(dow from v_local_start)::integer;
  if not (v_day = any(coalesce(biz.days, array[1,2,3,4,5,6]))) then
    raise exception 'Бизнес не работает в выбранный день';
  end if;

  select * into svc
  from public.services
  where id = new.service_id
    and business_id = new.business_id
    and is_active = true;
  if not found then
    raise exception 'Услуга не найдена или больше недоступна';
  end if;

  if new.duration_min is distinct from svc.duration_min
     or new.price_rub is distinct from svc.price_rub
     or new.ends_at is distinct from new.starts_at + make_interval(mins => svc.duration_min) then
    raise exception 'Услуга изменилась. Обновите страницу и выберите время заново';
  end if;

  if new.employee_id is not null then
    select * into emp
    from public.employees
    where id = new.employee_id
      and business_id = new.business_id
      and is_active = true;
    if not found then
      raise exception 'Выбранный специалист недоступен';
    end if;
    if not exists (
      select 1 from public.employee_services
      where employee_id = new.employee_id
        and service_id = new.service_id
    ) then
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

  if v_close <= v_open then
    raise exception 'У выбранного специалиста нет рабочего интервала в расписании бизнеса';
  end if;
  if v_local_start::time < v_open or v_local_end::time > v_close then
    raise exception 'Выбранное время находится вне рабочего расписания бизнеса или специалиста';
  end if;

  if (biz.break_start is null) <> (biz.break_end is null) then
    raise exception 'В расписании бизнеса некорректно указан перерыв';
  end if;
  if biz.break_start is not null and biz.break_end is not null then
    v_break_start := biz.break_start::time;
    v_break_end := biz.break_end::time;
    if v_break_end <= v_break_start then
      raise exception 'В расписании бизнеса некорректно указан перерыв';
    end if;
    if v_local_start::time < v_break_end and v_local_end::time > v_break_start then
      raise exception 'Выбранное время пересекается с перерывом бизнеса';
    end if;
  end if;

  select full_name, phone into v_client_name, v_client_phone
  from public.profiles
  where id = new.client_id;
  if not found then
    raise exception 'Профиль клиента не найден';
  end if;

  new.svc_name := svc.name;
  new.client_name := coalesce(v_client_name, 'Клиент');
  new.client_phone := v_client_phone;

  if new.status in ('pending','confirmed') then
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));
    if exists (
      select 1 from public.bookings bk
      where bk.business_id = new.business_id
        and bk.id is distinct from new.id
        and bk.status in ('pending','confirmed')
        and bk.starts_at < new.ends_at
        and bk.ends_at > new.starts_at
        and (
          new.employee_id is null
          or bk.employee_id is null
          or bk.employee_id = new.employee_id
        )
    ) then
      raise exception using errcode='23P01', message='Это время уже занято. Выберите другое.';
    end if;
  end if;

  return new;
end;
$function$


