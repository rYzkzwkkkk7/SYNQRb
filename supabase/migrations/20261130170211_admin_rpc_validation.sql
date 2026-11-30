create or replace function public.admin_set_business_status(p_biz uuid,p_status text,p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  b public.businesses;
begin
  if not (public.has_perm('moderate_business') or public.has_perm('manage_businesses')) then
    raise exception 'Недостаточно прав';
  end if;
  if p_status is null or p_status not in ('approved','rejected','blocked','pending') then
    raise exception 'Неверный статус';
  end if;
  if p_status in ('rejected','blocked') and coalesce(trim(p_reason),'') = '' then
    raise exception 'Укажите причину';
  end if;

  select * into b from public.businesses where id = p_biz for update;
  if not found then raise exception 'Бизнес не найден'; end if;

  perform set_config('synqre.sys','1',true);
  update public.businesses set status = p_status where id = p_biz;
  perform set_config('synqre.sys','',true);

  perform public.log_admin('Бизнес «' || b.name || '»: ' || p_status || coalesce(' (' || p_reason || ')',''));
  if b.status is distinct from p_status then
    insert into public.notifications(user_id,title)
    values (b.owner_id,'Статус «' || b.name || '»: ' || p_status || coalesce('. ' || p_reason,''));
  end if;
end;
$function$;

revoke execute on function public.admin_set_business_status(uuid,text,text) from public, anon;
grant execute on function public.admin_set_business_status(uuid,text,text) to authenticated;

-- Internal plan grant helper; callers perform their own authorization checks.
create or replace function public.grant_plan(p_biz uuid,p_plan text,p_days integer,p_by text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  cur public.subscriptions;
  base timestamptz;
  v_price integer;
begin
  if p_biz is null or not exists(select 1 from public.businesses where id=p_biz) then
    raise exception 'Бизнес не найден';
  end if;
  if p_plan is null then raise exception 'Неизвестный тариф'; end if;
  select price_rub into v_price from public.subscription_plans where plan=p_plan and active=true;
  if not found then raise exception 'Неизвестный или отключённый тариф'; end if;
  if p_days is null or p_days<=0 then raise exception 'Укажите срок действия тарифа (дни)'; end if;

  perform pg_advisory_xact_lock(hashtext(p_biz::text));
  insert into public.subscriptions(business_id)
  values (p_biz)
  on conflict do nothing;

  select * into cur
  from public.subscriptions
  where business_id=p_biz
  for update;

  base := case when cur.plan=p_plan and cur.current_period_end>now()
    then cur.current_period_end else now() end;

  update public.subscriptions
  set plan=p_plan,
      price_rub=v_price,
      plan_start=case when cur.plan=p_plan and cur.current_period_end>now()
        then cur.plan_start else current_date end,
      current_period_end=base+(p_days||' days')::interval,
      status='active',
      plan_log=jsonb_build_array(
        jsonb_build_object('d',current_date,'p',p_plan,'by',coalesce(p_by,'система'),'days',p_days)
      )||coalesce(plan_log,'[]'::jsonb)
  where business_id=p_biz;
end;
$function$;

revoke execute on function public.grant_plan(uuid,text,integer,text) from public, anon, authenticated;

-- Harden existing tariff and verification actions against invalid inputs and stale records.

create or replace function public.admin_set_plan(p_biz uuid, p_plan text, p_days integer)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  biz_name text;
begin
  if not public.has_perm('manage_tariffs') then
    raise exception 'Недостаточно прав';
  end if;

  select name into biz_name from public.businesses where id = p_biz;
  if biz_name is null then
    raise exception 'Бизнес не найден';
  end if;

  if p_plan is null or not exists (
    select 1 from public.subscription_plans where plan = p_plan
  ) then
    raise exception 'Неизвестный тариф';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_biz::text));
  insert into public.subscriptions(business_id)
  values (p_biz)
  on conflict do nothing;

  if p_plan = 'FREE' then
    update public.subscriptions
    set plan = 'FREE',
        price_rub = 0,
        status = 'active',
        current_period_end = null,
        plan_start = current_date,
        plan_log = jsonb_build_array(
          jsonb_build_object('d', current_date, 'p', 'FREE', 'by', 'администратор')
        ) || coalesce(plan_log, '[]'::jsonb)
    where business_id = p_biz;
  else
    perform public.grant_plan(p_biz, p_plan, p_days, 'администратор');
  end if;

  perform public.log_admin('Тариф ' || p_plan || ': ' || biz_name);
  insert into public.notifications(user_id, title)
  select owner_id, 'Вам назначен тариф ' || p_plan
  from public.businesses
  where id = p_biz;
end;
$$;

create or replace function public.admin_decide_verification(p_id uuid, p_ok boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.verification_requests;
  b public.businesses;
begin
  if not public.has_perm('verify') then
    raise exception 'Недостаточно прав';
  end if;
  if p_ok is null then
    raise exception 'Не указано решение по заявке';
  end if;

  select * into r
  from public.verification_requests
  where id = p_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Заявка уже обработана или не найдена';
  end if;

  if not p_ok and coalesce(trim(p_reason), '') = '' then
    raise exception 'Укажите причину отказа';
  end if;

  select * into b from public.businesses where id = r.business_id;
  if not found then
    raise exception 'Бизнес не найден';
  end if;

  update public.verification_requests
  set status = case when p_ok then 'approved' else 'rejected' end,
      reason = p_reason,
      decided_by = auth.uid(),
      decided_at = now()
  where id = p_id;

  if p_ok then
    perform set_config('synqre.sys', '1', true);
    update public.businesses set verified = true where id = r.business_id;
    perform set_config('synqre.sys', '', true);
  end if;

  perform public.log_admin(
    'Верификация «' || b.name || '»: ' ||
    case when p_ok then 'одобрена' else 'отклонена (' || p_reason || ')' end
  );

  insert into public.notifications(user_id, title)
  values (
    b.owner_id,
    case when p_ok
      then 'Бизнес «' || b.name || '» подтверждён: галочка выдана'
      else 'Верификация «' || b.name || '» отклонена: ' || p_reason
    end
  );
end;
$$;

create or replace function public.admin_revoke_verification(p_biz uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  b public.businesses;
begin
  if not public.has_perm('verify') then
    raise exception 'Недостаточно прав';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Укажите причину';
  end if;

  select * into b from public.businesses where id = p_biz for update;
  if not found then
    raise exception 'Бизнес не найден';
  end if;
  if not b.verified then
    raise exception 'У бизнеса нет активной отметки верификации';
  end if;

  perform set_config('synqre.sys', '1', true);
  update public.businesses set verified = false where id = p_biz;
  perform set_config('synqre.sys', '', true);

  perform public.log_admin('Галочка снята «' || b.name || '»: ' || p_reason);
  insert into public.notifications(user_id, title)
  values (b.owner_id, 'Галочка «' || b.name || '» снята: ' || p_reason);
end;
$$;
