-- Harden promo redemption snapshots and financial rule invariants.
-- This migration is intentionally kept in a review branch; do not apply to production
-- until the related preview and transaction checks are approved.

-- promo_check() is called from redeem_promo() after the promo row is locked.
-- It must be VOLATILE so its usage-count queries see commits that happened while
-- redeem_promo() was waiting for that row lock.
create or replace function public.promo_check(p_code text, p_uid uuid)
returns public.promo_codes
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  c public.promo_codes;
  urole text;
  used int;
  mine int;
begin
  if p_uid is null then raise exception 'Войдите в аккаунт'; end if;
  select * into c from public.promo_codes where code = upper(trim(p_code));
  if not found then raise exception 'Код не найден'; end if;
  select role into urole from public.profiles where id = p_uid;
  if not found then raise exception 'Профиль не найден'; end if;
  if c.status <> 'active' then raise exception 'Код приостановлен или завершён'; end if;
  if c.starts_at > now() then raise exception 'Код ещё не действует'; end if;
  if c.ends_at is not null and c.ends_at < now() then raise exception 'Срок действия кода закончился'; end if;
  if c.audience <> 'ALL' and c.audience <> urole then raise exception 'Код недоступен для вашего типа аккаунта'; end if;

  select count(*) into used from public.promo_redemptions where code_id = c.id;
  if c.max_uses is not null and used >= c.max_uses then raise exception 'Лимит активаций исчерпан'; end if;
  select count(*) into mine from public.promo_redemptions where code_id = c.id and user_id = p_uid;
  if mine >= c.per_user then raise exception 'Вы уже использовали этот код'; end if;
  return c;
end;
$function$;

-- Enforce the same active-plan rule in the admin RPC for FREE and paid plans.
create or replace function public.admin_set_plan(p_biz uuid, p_plan text, p_days integer)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare biz_name text;
begin
  if not public.has_perm('manage_tariffs') then raise exception 'Недостаточно прав'; end if;
  select name into biz_name from public.businesses where id = p_biz;
  if biz_name is null then raise exception 'Бизнес не найден'; end if;
  if p_plan is null or not exists (
    select 1 from public.subscription_plans where plan = p_plan and active = true
  ) then raise exception 'Неизвестный или отключённый тариф'; end if;

  perform pg_advisory_xact_lock(hashtext(p_biz::text));
  insert into public.subscriptions(business_id) values (p_biz) on conflict do nothing;

  if p_plan = 'FREE' then
    update public.subscriptions
    set plan = 'FREE', price_rub = 0, status = 'active',
        current_period_end = null, plan_start = current_date,
        plan_log = jsonb_build_array(jsonb_build_object('d', current_date, 'p', 'FREE', 'by', 'администратор')) || coalesce(plan_log, '[]'::jsonb)
    where business_id = p_biz;
  else
    perform public.grant_plan(p_biz, p_plan, p_days, 'администратор');
  end if;

  perform public.log_admin('Тариф ' || p_plan || ': ' || biz_name);
  insert into public.notifications(user_id, title)
  select owner_id, 'Вам назначен тариф ' || p_plan from public.businesses where id = p_biz;
end;
$function$;

alter table public.promo_codes
  add constraint promo_codes_reward_value_guard
  check (
    (reward_type = 'synqre' and reward_value > 0)
    or (reward_type = 'discount' and reward_value between 1 and 100)
    or (reward_type = 'plan' and reward_value >= 0)
  ),
  add constraint promo_codes_usage_limits_guard
  check (per_user > 0 and (max_uses is null or max_uses > 0)),
  add constraint promo_codes_date_window_guard
  check (starts_at is null or ends_at is null or ends_at > starts_at);

alter table public.synqre_ledger
  add constraint synqre_ledger_kind_sign_guard
  check ((kind = 'earn' and amount > 0) or (kind = 'spend' and amount < 0) or kind = 'adjust');

alter table public.synqre_rules
  add constraint synqre_rules_spend_positive_guard
  check ((kind = 'spend' and amount > 0) or (kind = 'earn' and amount >= 0));

alter table public.subscription_plans
  add constraint subscription_plans_nonnegative_limits_guard
  check (price_rub >= 0 and max_services >= 0 and max_employees >= 0 and max_promos >= 0);

alter table public.subscriptions
  add constraint subscriptions_nonnegative_price_guard
  check (price_rub >= 0);

alter table public.referrals
  add constraint referrals_no_self_referral_guard check (inviter <> invitee);

-- Business promotion values are also checked in the UI; enforce them in the database.
alter table public.promotions
  add constraint promotions_value_guard
  check (
    (kind = 'percent' and value between 1 and 99)
    or (kind = 'fixed' and value > 0)
    or kind = 'special'
  ),
  add constraint promotions_title_guard
  check (length(trim(title)) > 0);
