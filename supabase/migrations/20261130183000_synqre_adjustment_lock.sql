create or replace function public.admin_adjust_synqre(p_user uuid, p_amount integer, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  bal int;
begin
  if not public.has_perm('manage_synqre') then
    raise exception 'Недостаточно прав';
  end if;
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'Пользователь не найден';
  end if;
  if p_amount is null or p_amount = 0 then
    raise exception 'Укажите количество';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Укажите причину';
  end if;

  -- Share the same per-user transaction lock as spend_synqre to prevent
  -- concurrent spending and manual adjustments from producing a negative balance.
  perform pg_advisory_xact_lock(hashtext(p_user::text));

  select coalesce(sum(amount), 0) into bal
  from public.synqre_ledger
  where user_id = p_user;

  if bal + p_amount < 0 then
    raise exception 'Баланс не может стать отрицательным (сейчас %)', bal;
  end if;

  insert into public.synqre_ledger(user_id, amount, reason, kind, created_by)
  values (p_user, p_amount, p_reason, 'adjust', auth.uid());

  perform public.log_admin('Корректировка SYNQRE ' || p_amount || ': ' || p_reason);
end;
$function$;