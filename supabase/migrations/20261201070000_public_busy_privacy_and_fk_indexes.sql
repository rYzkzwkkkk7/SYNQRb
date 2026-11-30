-- Do not expose internal booking UUIDs through the public availability RPC.
-- The client creates a local synthetic key from the public slot fields instead.
create or replace function public.public_busy()
returns table(id uuid, business_id uuid, employee_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $function$
  select null::uuid, bk.business_id, bk.employee_id, bk.starts_at, bk.ends_at
  from public.bookings bk
  join public.businesses b on b.id = bk.business_id
  where bk.status in ('pending', 'confirmed')
    and bk.ends_at > now()
    and b.status = 'approved';
$function$;

revoke all on function public.public_busy() from public;
grant execute on function public.public_busy() to anon, authenticated;

-- Cover foreign-key lookups that Supabase's Performance Advisor identified.
create index if not exists bookings_employee_id_idx on public.bookings (employee_id);
create index if not exists bookings_service_id_idx on public.bookings (service_id);
create index if not exists business_members_user_id_idx on public.business_members (user_id);
create index if not exists businesses_category_id_idx on public.businesses (category_id);
create index if not exists employee_services_service_id_idx on public.employee_services (service_id);
create index if not exists employees_business_id_idx on public.employees (business_id);
create index if not exists favorites_business_id_idx on public.favorites (business_id);
create index if not exists promo_redemptions_user_id_idx on public.promo_redemptions (user_id);
create index if not exists promotions_service_id_idx on public.promotions (service_id);
create index if not exists reviews_business_id_idx on public.reviews (business_id);
create index if not exists reviews_client_id_idx on public.reviews (client_id);
create index if not exists user_blocks_blocked_by_idx on public.user_blocks (blocked_by);
create index if not exists working_hours_business_id_idx on public.working_hours (business_id);
create index if not exists working_hours_employee_id_idx on public.working_hours (employee_id);

-- Enforce booking status transitions on the database, not only in the UI.
-- Clients may only cancel their own pending/confirmed bookings or reschedule them.
-- Business members/admins may confirm/reject pending bookings, and complete,
-- mark no-show, or cancel confirmed bookings. Terminal states cannot be reopened
-- or have their scheduled time changed by the client.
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
    if new.status is distinct from old.status then
      if auth.uid() = old.client_id then
        if old.status not in ('pending', 'confirmed') then
          raise exception 'Завершённую или отменённую запись нельзя отменить';
        end if;
        if new.status <> 'cancelled' then
          raise exception 'Клиент может только отменить свою запись';
        end if;
        if new.starts_at is distinct from old.starts_at
           or new.ends_at is distinct from old.ends_at then
          raise exception 'Нельзя менять время одновременно с отменой записи';
        end if;
      elsif public.is_member(old.business_id) or public.is_admin() then
        if old.status = 'pending' then
          if new.status not in ('confirmed', 'rejected', 'cancelled') then
            raise exception 'Недопустимый переход статуса записи';
          end if;
        elsif old.status = 'confirmed' then
          if new.status not in ('done', 'noshow', 'cancelled') then
            raise exception 'Недопустимый переход статуса записи';
          end if;
        else
          raise exception 'Завершённую или отменённую запись нельзя изменить';
        end if;
      else
        raise exception 'Нет доступа к изменению статуса записи';
      end if;

      if new.status = 'done' and new.ends_at > now() then
        raise exception 'Нельзя завершить запись до окончания назначенного времени';
      end if;
      if new.status = 'noshow' and new.starts_at > now() then
        raise exception 'Нельзя отметить неявку до времени записи';
      end if;
    end if;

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

      if (new.starts_at is distinct from old.starts_at
          or new.ends_at is distinct from old.ends_at)
         and old.status not in ('pending', 'confirmed') then
        raise exception 'Нельзя переносить завершённую или отменённую запись';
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
       and new.ends_at is not distinct from old.ends_at then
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

  return new;
end;
$function$;
