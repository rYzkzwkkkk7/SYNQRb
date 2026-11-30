-- Harden reward and promo RPCs for blocked users and validate business ownership.

create or replace function public.redeem_promo(p_code text, p_business uuid default null)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  c public.promo_codes;
  u uuid := auth.uid();
  b uuid := p_business;
  msg text;
  mine int;
begin
  if u is null then raise exception 'Войдите в аккаунт'; end if;
  if public.is_blocked(u) then raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.'; end if;

  if b is not null and not exists (
    select 1 from public.businesses where id = b and owner_id = u
  ) then
    raise exception 'Можно выбрать только свой бизнес';
  end if;

  perform 1 from public.promo_codes where code = upper(trim(p_code)) for update;
  c := public.promo_check(p_code, u);
  select count(*) into mine
  from public.promo_redemptions
  where code_id = c.id and user_id = u;

  if c.reward_type = 'synqre' then
    insert into public.synqre_ledger(user_id, amount, reason, ref, kind)
    values (u, c.reward_value, 'Промокод ' || c.code, 'promo:' || c.id::text || ':' || (mine + 1)::text, 'earn');
    msg := 'начислено ' || c.reward_value || ' SYNQRE';
  elsif c.reward_type = 'plan' then
    if b is null then
      select id into b from public.businesses where owner_id = u order by created_at limit 1;
    end if;
    if b is null or not exists(select 1 from public.businesses where id = b and owner_id = u) then
      raise exception 'Для этого кода нужен ваш бизнес';
    end if;
    perform public.grant_plan(b, c.reward_plan, c.reward_days, 'промокод ' || c.code);
    msg := 'тариф ' || c.reward_plan || ' на ' || c.reward_days || ' дн.';
  else
    insert into public.synqre_perks(user_id, key, note)
    values (u, 'tariff_discount', 'Скидка ' || c.reward_value || '% по промокоду ' || c.code);
    msg := 'скидка ' || c.reward_value || '% на тариф сохранена';
  end if;

  insert into public.promo_redemptions(code_id, user_id, business_id)
  values (c.id, u, b);
  return msg;
end;
$$;

create or replace function public.spend_synqre(p_rule text, p_business uuid default null)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.synqre_rules;
  bal int;
  u uuid := auth.uid();
  b public.businesses;
begin
  if u is null then raise exception 'Войдите в аккаунт'; end if;
  if public.is_blocked(u) then raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.'; end if;

  select * into r from public.synqre_rules where key = p_rule and kind = 'spend' and active;
  if not found then raise exception 'Это преимущество недоступно'; end if;

  perform pg_advisory_xact_lock(hashtext(u::text));
  select coalesce(sum(amount), 0) into bal from public.synqre_ledger where user_id = u;
  if bal < r.amount then raise exception 'Недостаточно SYNQRE: нужно %, на балансе %', r.amount, bal; end if;

  if p_rule <> 'tariff_discount' then
    select * into b from public.businesses where id = p_business and owner_id = u;
    if not found then raise exception 'Выберите свой бизнес'; end if;
  end if;

  perform set_config('synqre.sys', '1', true);
  if p_rule = 'boost7' then
    update public.businesses set boost_until = greatest(coalesce(boost_until, now()), now()) + interval '7 days' where id = b.id;
  elsif p_rule = 'promote3' then
    update public.businesses set promo_until = greatest(coalesce(promo_until, now()), now()) + interval '3 days' where id = b.id;
  elsif p_rule = 'design' then
    update public.businesses set design_until = greatest(coalesce(design_until, now()), now()) + interval '30 days' where id = b.id;
  elsif p_rule = 'offer_slot' then
    update public.businesses set extra_promos = extra_promos + 1 where id = b.id;
  else
    insert into public.synqre_perks(user_id, key, note)
    values (u, 'tariff_discount', 'Скидка на тариф (куплена за SYNQRE)');
  end if;
  perform set_config('synqre.sys', '', true);

  insert into public.synqre_ledger(user_id, amount, reason, kind)
  values (u, -r.amount, r.title, 'spend');
  return r.title;
end;
$$;

create or replace function public.use_referral(p_code text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  inv uuid;
begin
  if auth.uid() is null then raise exception 'Войдите в аккаунт'; end if;
  if public.is_blocked(auth.uid()) then raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.'; end if;

  select id into inv from public.profiles where ref_code = lower(trim(p_code));
  if inv is null then raise exception 'Код приглашения не найден'; end if;
  if inv = auth.uid() then raise exception 'Нельзя пригласить самого себя'; end if;

  insert into public.referrals(inviter, invitee)
  values (inv, auth.uid())
  on conflict do nothing;

  if not found then raise exception 'Вы уже использовали код приглашения'; end if;
  return 'ok';
end;
$$;

create or replace function public.synqre_grant(p_user uuid, p_rule text, p_ref text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.synqre_rules;
begin
  if public.is_blocked(p_user) then return; end if;

  select * into r from public.synqre_rules where key = p_rule and kind = 'earn' and active;
  if not found or r.amount <= 0 then return; end if;

  insert into public.synqre_ledger(user_id, amount, reason, ref, kind)
  values (p_user, r.amount, r.title, p_rule || ':' || p_ref, 'earn')
  on conflict do nothing;
end;
$$;
