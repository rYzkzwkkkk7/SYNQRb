-- The provisioning function is intentionally service-role-only.
-- New Supabase secret API keys do not expose the legacy request.jwt.claim.role
-- setting, so authorization must rely on function EXECUTE privileges.
CREATE OR REPLACE FUNCTION public.create_owner_test_business(p_owner uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_business uuid;
  v_service uuid;
  v_employee uuid;
begin
  if p_owner is null or not exists (
    select 1 from public.profiles where id = p_owner and role = 'BUSINESS'
  ) then
    raise exception 'Некорректный тестовый владелец';
  end if;

  perform set_config('synqre.sys', '1', true);
  insert into public.businesses (
    owner_id, category_id, name, slug, description, address, phone, status,
    city, owner_name, open_time, close_time, days, timezone, verified
  ) values (
    p_owner, 1, 'SYNQR — Тестовый бизнес',
    'synqr-test-' || substr(p_owner::text, 1, 8),
    'Демонстрационная карточка для проверки функций предпринимателя.',
    'Тестовый адрес', '+70000000000', 'approved',
    'Тестовый город', 'Тестовый предприниматель', '09:00', '18:00',
    array[1,2,3,4,5,6], 'Europe/Moscow', false
  ) returning id into v_business;

  insert into public.subscriptions (business_id, plan, price_rub, status)
  values (v_business, 'FREE', 0, 'active')
  on conflict (business_id) do update set plan='FREE', price_rub=0, status='active';

  insert into public.services (business_id, name, price_rub, duration_min, is_active, description)
  values (v_business, 'Тестовая услуга', 500, 60, true, 'Услуга для проверки записи')
  returning id into v_service;

  insert into public.employees (business_id, name, is_active, open_time, close_time)
  values (v_business, 'Тестовый специалист', true, '09:00', '18:00')
  returning id into v_employee;

  insert into public.employee_services(employee_id, service_id)
  values (v_employee, v_service);

  perform set_config('synqre.sys', '', true);
  return v_business;
exception when others then
  perform set_config('synqre.sys', '', true);
  raise;
end;
$function$;

REVOKE ALL ON FUNCTION public.create_owner_test_business(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_owner_test_business(uuid) TO service_role;
