-- Enforce subscription limits in the database, not only in the UI.
-- Serialize quota checks per business to prevent concurrent inserts exceeding a cap.
create or replace function public.guard_subscription_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_plan text;
  v_cap integer;
  v_extra integer := 0;
  v_count integer := 0;
  v_new_uses_slot boolean := false;
begin
  if new.business_id is null then
    raise exception 'Не указан бизнес для проверки тарифа';
  end if;

  if tg_op = 'UPDATE' and new.business_id is distinct from old.business_id then
    raise exception 'Нельзя переносить объект между бизнесами';
  end if;

  -- Trusted platform tariff administrators can perform support operations.
  if public.has_perm('manage_tariffs') then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.business_id::text));

  select
    case
      when s.current_period_end is not null and s.current_period_end <= now() then 'FREE'
      else coalesce(s.plan,'FREE')
    end,
    coalesce(b.extra_promos,0)
  into v_plan,v_extra
  from public.businesses b
  left join public.subscriptions s on s.business_id=b.id
  where b.id=new.business_id;

  if not found then
    raise exception 'Бизнес не найден';
  end if;

  if tg_table_name = 'services' then
    if tg_op = 'UPDATE' then return new; end if;
    select max_services into v_cap from public.subscription_plans where plan=v_plan;
    v_cap := coalesce(v_cap,3);
    select count(*) into v_count from public.services where business_id=new.business_id;
    if v_count >= v_cap then
      raise exception 'Лимит тарифа %: максимум % услуг. Удалите услугу или измените тариф.',v_plan,v_cap;
    end if;
    return new;
  end if;

  if tg_table_name = 'employees' then
    if tg_op = 'UPDATE' then return new; end if;
    select max_employees into v_cap from public.subscription_plans where plan=v_plan;
    v_cap := coalesce(v_cap,1);
    select count(*) into v_count from public.employees where business_id=new.business_id;
    if v_count >= v_cap then
      raise exception 'Лимит тарифа %: максимум % сотрудников. Удалите сотрудника или измените тариф.',v_plan,v_cap;
    end if;
    return new;
  end if;

  if tg_table_name = 'promotions' then
    v_new_uses_slot := new.status <> 'disabled' and new.ends_on >= current_date;
    if not v_new_uses_slot then return new; end if;

    -- Editing an existing counted promotion does not consume another slot.
    if tg_op = 'UPDATE'
       and old.status <> 'disabled'
       and old.ends_on >= current_date then
      return new;
    end if;

    select max_promos into v_cap from public.subscription_plans where plan=v_plan;
    v_cap := coalesce(v_cap,1) + v_extra;
    select count(*) into v_count
    from public.promotions
    where business_id=new.business_id
      and status <> 'disabled'
      and ends_on >= current_date
      and id is distinct from new.id;

    if v_count >= v_cap then
      raise exception 'Лимит тарифа %: максимум % активных акций. Отключите акцию или измените тариф.',v_plan,v_cap;
    end if;
    return new;
  end if;

  return new;
end;
$function$;

drop trigger if exists services_plan_quota_t on public.services;
create trigger services_plan_quota_t
before insert or update of business_id on public.services
for each row execute function public.guard_subscription_quota();

drop trigger if exists employees_plan_quota_t on public.employees;
create trigger employees_plan_quota_t
before insert or update of business_id on public.employees
for each row execute function public.guard_subscription_quota();

drop trigger if exists promotions_plan_quota_t on public.promotions;
create trigger promotions_plan_quota_t
before insert or update of status, ends_on, business_id on public.promotions
for each row execute function public.guard_subscription_quota();

revoke execute on function public.guard_subscription_quota() from public, anon, authenticated;
