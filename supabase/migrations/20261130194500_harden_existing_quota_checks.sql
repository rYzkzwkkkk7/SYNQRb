create or replace function public.chk_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  lim integer;
  cnt integer;
  extra integer := 0;
  old_included boolean := false;
  new_included boolean := false;
begin
  if tg_table_name = 'promotions' then
    new_included := new.status <> 'disabled' and new.ends_on >= current_date;
    if not new_included then
      return new;
    end if;
    if tg_op = 'UPDATE' and new.business_id is not distinct from old.business_id then
      old_included := old.status <> 'disabled' and old.ends_on >= current_date;
      if old_included then return new; end if;
    end if;
  elsif tg_op = 'UPDATE' and new.business_id is not distinct from old.business_id then
    return new;
  end if;

  -- Share one business-level lock with plan changes and SYNQRE quota purchases.
  perform pg_advisory_xact_lock(hashtext(new.business_id::text));

  if tg_table_name = 'services' then
    lim := public.plan_limit(new.business_id, 'services');
    select count(*) into cnt
    from public.services
    where business_id = new.business_id;
  elsif tg_table_name = 'employees' then
    lim := public.plan_limit(new.business_id, 'employees');
    select count(*) into cnt
    from public.employees
    where business_id = new.business_id;
  elsif tg_table_name = 'promotions' then
    lim := public.plan_limit(new.business_id, 'promos');
    select coalesce(extra_promos, 0) into extra
    from public.businesses
    where id = new.business_id;
    lim := coalesce(lim, 0) + coalesce(extra, 0);
    select count(*) into cnt
    from public.promotions
    where business_id = new.business_id
      and status <> 'disabled'
      and ends_on >= current_date;
  else
    raise exception 'Неизвестный тип лимита';
  end if;

  if lim is null then
    raise exception 'Не удалось определить лимит тарифа. Обратитесь в поддержку.';
  end if;

  if cnt >= lim then
    raise exception 'Лимит тарифа исчерпан (максимум %). Повысьте тариф, используйте промокод или SYNQRE.', lim;
  end if;

  return new;
end;
$function$;

drop trigger if exists chk_limit_s on public.services;
create trigger chk_limit_s
before insert or update of business_id on public.services
for each row execute function public.chk_limit();

drop trigger if exists chk_limit_e on public.employees;
create trigger chk_limit_e
before insert or update of business_id on public.employees
for each row execute function public.chk_limit();

drop trigger if exists chk_limit_p on public.promotions;
create trigger chk_limit_p
before insert or update of business_id,status,ends_on on public.promotions
for each row execute function public.chk_limit();

revoke execute on function public.chk_limit() from public, anon, authenticated;