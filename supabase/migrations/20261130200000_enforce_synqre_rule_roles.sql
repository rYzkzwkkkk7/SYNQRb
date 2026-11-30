create or replace function public.synqre_grant(p_user uuid, p_rule text, p_ref text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  r public.synqre_rules;
  v_role text;
begin
  if p_user is null or public.is_blocked(p_user) then return; end if;

  select role into v_role
  from public.profiles
  where id = p_user;
  if not found then return; end if;

  select * into r
  from public.synqre_rules
  where key = p_rule and kind = 'earn' and active;
  if not found or r.amount <= 0 then return; end if;

  if r.role <> 'ALL' and r.role <> v_role then return; end if;

  insert into public.synqre_ledger(user_id, amount, reason, ref, kind)
  values (p_user, r.amount, r.title, p_rule || ':' || p_ref, 'earn')
  on conflict do nothing;
end;
$function$;

create or replace function public.spend_synqre(p_rule text, p_business uuid default null)
returns text
language plpgsql
security definer
set search_path = public
as $function$
declare
  r public.synqre_rules;
  bal integer;
  u uuid := auth.uid();
  v_role text;
  b public.businesses;
begin
  if u is null then raise exception 'Войдите в аккаунт'; end if;
  if public.is_blocked(u) then raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.'; end if;

  select role into v_role from public.profiles where id = u;
  if not found then raise exception 'Профиль не найден'; end if;

  select * into r
  from public.synqre_rules
  where key = p_rule and kind = 'spend' and active;
  if not found or r.amount <= 0 then
    raise exception 'Это преимущество временно недоступно';
  end if;
  if r.role <> 'ALL' and r.role <> v_role then
    raise exception 'Это преимущество недоступно для вашего типа аккаунта';
  end if;

  perform pg_advisory_xact_lock(hashtext(u::text));
  select coalesce(sum(amount), 0) into bal
  from public.synqre_ledger
  where user_id = u;
  if bal < r.amount then
    raise exception 'Недостаточно SYNQRE: нужно %, на балансе %', r.amount, bal;
  end if;

  if p_rule <> 'tariff_discount' then
    select * into b
    from public.businesses
    where id = p_business and owner_id = u;
    if not found then raise exception 'Выберите свой бизнес'; end if;
    -- Coordinate SYNQRE purchases that change business quotas with quota checks.
    perform pg_advisory_xact_lock(hashtext(b.id::text));
  end if;

  perform set_config('synqre.sys', '1', true);
  if p_rule = 'boost7' then
    update public.businesses
    set boost_until = greatest(coalesce(boost_until, now()), now()) + interval '7 days'
    where id = b.id;
  elsif p_rule = 'promote3' then
    update public.businesses
    set promo_until = greatest(coalesce(promo_until, now()), now()) + interval '3 days'
    where id = b.id;
  elsif p_rule = 'design' then
    update public.businesses
    set design_until = greatest(coalesce(design_until, now()), now()) + interval '30 days'
    where id = b.id;
  elsif p_rule = 'offer_slot' then
    update public.businesses
    set extra_promos = extra_promos + 1
    where id = b.id;
  else
    insert into public.synqre_perks(user_id, key, note)
    values (u, 'tariff_discount', 'Скидка на тариф (куплена за SYNQRE)');
  end if;
  perform set_config('synqre.sys', '', true);

  insert into public.synqre_ledger(user_id, amount, reason, kind)
  values (u, -r.amount, r.title, 'spend');
  return r.title;
end;
$function$;