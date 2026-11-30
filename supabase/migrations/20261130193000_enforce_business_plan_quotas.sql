create or replace function public.enforce_business_plan_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_business uuid := new.business_id;
  v_plan text := 'FREE';
  v_limit integer := 0;
  v_used integer := 0;
  v_extra integer := 0;
begin
  if tg_op = 'UPDATE' and new.business_id is not distinct from old.business_id then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(v_business::text));

  select case
           when current_period_end is not null and current_period_end <= now() then 'FREE'
           else coalesce(plan, 'FREE')
         end
    into v_plan
  from public.subscriptions
  where business_id = v_business;

  if not found then v_plan := 'FREE'; end if;

  if tg_table_name = 'services' then
    select max_services into v_limit
    from public.subscription_plans where plan = v_plan;
    if not found then v_limit := 5; end if;
    select count(*) into v_used from public.services
    where business_id = v_business;
  elsif tg_table_name = 'employees' then
    select max_employees into v_limit
    from public.subscription_plans where plan = v_plan;
    if not found then v_limit := 2; end if;
    select count(*) into v_used from public.employees
    where business_id = v_business;
  elsif tg_table_name = 'promotions' then
    select max_promos into v_limit
    from public.subscription_plans where plan = v_plan;
    if not found then v_limit := 1; end if;
    select coalesce(extra_promos, 0) into v_extra
    from public.businesses where id = v_business;
    select count(*) into v_used from public.promotions
    where business_id = v_business
      and status <> 'disabled'
      and ends_on >= current_date;
    v_limit := v_limit + v_extra;
  else
    raise exception 'Неизвестный тип лимита';
  end if;

  if v_used >= v_limit then
    raise exception 'Достигнут лимит тарифа %: максимум % записей этого типа', v_plan, v_limit;
  end if;

  return new;
end;
$function$;

drop trigger if exists services_plan_quota_t on public.services;
create trigger services_plan_quota_t
before insert or update of business_id on public.services
for each row execute function public.enforce_business_plan_quota();

drop trigger if exists employees_plan_quota_t on public.employees;
create trigger employees_plan_quota_t
before insert or update of business_id on public.employees
for each row execute function public.enforce_business_plan_quota();

drop trigger if exists promotions_plan_quota_t on public.promotions;
create trigger promotions_plan_quota_t
before insert or update of business_id on public.promotions
for each row execute function public.enforce_business_plan_quota();

revoke execute on function public.enforce_business_plan_quota() from public, anon, authenticated;