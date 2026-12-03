-- Allow an authorized SYNCORE manager to repeat a completed client booking.
-- The trigger still validates the current business hours, service, employee, break and overlap.

create or replace function public.syncore_create_repeat_booking(
  p_business_id uuid,
  p_source_booking_id uuid,
  p_employee_id uuid,
  p_starts_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $repeat_booking$
declare
  v_source public.bookings;
  v_service public.services;
  v_employee public.employees;
  v_booking_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Требуется авторизация' using errcode='42501';
  end if;
  if not exists(
    select 1 from public.businesses b
    where b.id=p_business_id
      and (b.owner_id=auth.uid() or public.syncore_has_permission(p_business_id,'schedule.manage'))
  ) then
    raise exception 'Недостаточно прав для повторной записи' using errcode='42501';
  end if;
  if p_starts_at is null or p_starts_at<=now() then
    raise exception 'Выберите время в будущем';
  end if;

  select * into v_source from public.bookings
  where id=p_source_booking_id and business_id=p_business_id and status='done';
  if not found then
    raise exception 'Исходная завершённая запись не найдена';
  end if;

  select * into v_service from public.services
  where id=v_source.service_id and business_id=p_business_id and is_active=true;
  if not found then
    raise exception 'Услуга из исходной записи больше недоступна';
  end if;

  if p_employee_id is not null then
    select * into v_employee from public.employees
    where id=p_employee_id and business_id=p_business_id and is_active=true;
    if not found then raise exception 'Выбранный специалист недоступен'; end if;
    if not exists(select 1 from public.employee_services where employee_id=p_employee_id and service_id=v_service.id) then
      raise exception 'Специалист не оказывает выбранную услугу';
    end if;
  end if;

  perform set_config('app.syncore_repeat_booking','true',true);
  insert into public.bookings(
    business_id,service_id,employee_id,client_id,starts_at,ends_at,status,
    svc_name,price_rub,duration_min,emp_name,client_name,client_phone
  ) values(
    p_business_id,v_service.id,p_employee_id,v_source.client_id,p_starts_at,
    p_starts_at+make_interval(mins=>v_service.duration_min),'pending',
    v_service.name,v_service.price_rub,v_service.duration_min,
    v_employee.name,coalesce(v_source.client_name,'Клиент'),v_source.client_phone
  )
  returning id into v_booking_id;
  return v_booking_id;
end;
$repeat_booking$;

revoke execute on function public.syncore_create_repeat_booking(uuid,uuid,uuid,timestamptz) from public,anon;
grant execute on function public.syncore_create_repeat_booking(uuid,uuid,uuid,timestamptz) to authenticated;
comment on function public.syncore_create_repeat_booking(uuid,uuid,uuid,timestamptz) is
'Creates a pending repeat booking for a client only when the caller can manage the business schedule; the booking trigger validates service, hours, break and conflicts.';
