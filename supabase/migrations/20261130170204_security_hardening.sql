-- Restrict account-block lookup and tighten administrative unblock rules.
create or replace function public.admin_unblock_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  target_role text;
begin
  if not has_perm('block_users') then
    raise exception 'Недостаточно прав';
  end if;
  if p_user is null then raise exception 'Пользователь не найден'; end if;

  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select role into target_role from profiles where id = p_user;
  if target_role is null then
    raise exception 'Пользователь не найден';
  end if;
  if target_role = 'OWNER' then
    raise exception 'Нельзя разблокировать владельца через панель администратора';
  end if;
  if target_role = 'ADMIN' and not is_owner() then
    raise exception 'Администраторов может разблокировать только владелец';
  end if;

  update user_blocks
  set lifted_at = now(), lifted_by = auth.uid()
  where user_id = p_user and lifted_at is null;

  if not found then
    raise exception 'Активная блокировка не найдена';
  end if;

  perform log_admin('Разблокировка пользователя ' || p_user::text);
  insert into notifications(user_id, title)
  values (p_user, 'Ваш аккаунт разблокирован');
end;
$$;

create or replace function public.admin_block_user(p_user uuid, p_reason text, p_days integer default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  target_role text;
begin
  if not has_perm('block_users') then raise exception 'Недостаточно прав'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Укажите причину блокировки'; end if;
  if p_days is not null and p_days < 1 then raise exception 'Срок блокировки должен быть не меньше одного дня'; end if;
  if p_user is null then raise exception 'Пользователь не найден'; end if;
  if p_user = auth.uid() then raise exception 'Нельзя заблокировать себя'; end if;

  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select role into target_role from profiles where id = p_user;
  if target_role is null then raise exception 'Пользователь не найден'; end if;
  if target_role = 'OWNER' then raise exception 'Нельзя заблокировать владельца'; end if;
  if target_role = 'ADMIN' and not is_owner() then raise exception 'Администраторов блокирует только владелец'; end if;

  update user_blocks set lifted_at = now(), lifted_by = auth.uid()
  where user_id = p_user and lifted_at is null;

  insert into user_blocks(user_id, reason, until, blocked_by)
  values (p_user, p_reason, case when p_days is null then null else now() + (p_days || ' days')::interval end, auth.uid());

  perform log_admin('Блокировка пользователя ' || p_user::text || ': ' || p_reason || coalesce(' (' || p_days || ' дн.)', ' (бессрочно)'));
  insert into notifications(user_id, title)
  values (p_user, 'Ваш аккаунт заблокирован: ' || p_reason);
end;
$$;

create or replace function public.public_busy()
returns table(id uuid, business_id uuid, employee_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
  select bk.id, bk.business_id, bk.employee_id, bk.starts_at, bk.ends_at
  from bookings bk
  join businesses b on b.id = bk.business_id
  where bk.status in ('pending', 'confirmed')
    and bk.ends_at > now()
    and b.status = 'approved';
$$;

revoke execute on function public.is_blocked(uuid) from public, anon, authenticated;
