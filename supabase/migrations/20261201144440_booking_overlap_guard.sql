-- Serialize booking writes per business and reject overlaps where either
-- appointment is unassigned, or both appointments use the same employee.
create or replace function public.chk_booking_time()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  svc public.services;
  emp public.employees;
  biz_status text;
  v_client_name text;
  v_client_phone text;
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

    -- Status-only transitions to a non-booking state need no time validation.
    -- Reactivating a cancelled/rejected row must pass the full checks again.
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

  select status into biz_status
  from public.businesses
  where id = new.business_id;
  if biz_status is distinct from 'approved' then
    raise exception 'Запись доступна только в опубликованный бизнес';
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
    -- Lock the whole business to serialize "any employee" bookings against
    -- employee-specific bookings. The existing exclusion constraint remains
    -- as a second line of defence for identical employee keys.
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));

    if exists (
      select 1
      from public.bookings bk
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
      raise exception using
        errcode = '23P01',
        message = 'Это время уже занято. Выберите другое.';
    end if;
  end if;

  return new;
end;
$function$;
