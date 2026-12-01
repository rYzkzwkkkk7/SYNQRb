-- A pending/confirmed booking already occupies its slot. A status-only
-- pending <-> confirmed transition should not invalidate an older booking
-- solely because the business later tightened its opening hours. Still recheck
-- overlaps before confirmation; reactivating a cancelled row goes through the
-- full schedule validation below.
create or replace function public.chk_booking_time()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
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
       and new.status is not distinct from old.status then
      return new;
    end if;
    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at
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
$function$;
