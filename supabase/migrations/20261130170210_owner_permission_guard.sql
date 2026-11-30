create or replace function public.owner_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_role text;
begin
  if not public.is_owner() then
    raise exception 'Только владелец управляет ролями';
  end if;
  if p_role is null or p_role not in ('CLIENT','BUSINESS','ADMIN') then
    raise exception 'Недопустимая роль';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select role into target_role from public.profiles where id = p_user;
  if target_role is null then raise exception 'Пользователь не найден'; end if;
  if target_role = 'OWNER' then raise exception 'Роль владельца здесь не меняется'; end if;

  perform set_config('synqre.sys','1',true);
  update public.profiles set role = p_role where id = p_user;
  perform set_config('synqre.sys','',true);

  if p_role <> 'ADMIN' then
    delete from public.admin_permissions where user_id = p_user;
  end if;

  perform public.log_admin('Роль пользователя ' || p_user::text || ': ' || p_role);
end;
$function$;

revoke execute on function public.owner_set_role(uuid,text) from public, anon;
grant execute on function public.owner_set_role(uuid,text) to authenticated;

-- Restrict owner_set_perm to the permission identifiers used by the existing admin UI and RLS.
create or replace function public.owner_set_perm(p_user uuid, p_perm text, p_on boolean)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.is_owner() then
    raise exception 'Только владелец управляет правами';
  end if;

  if p_perm is null or p_perm not in (
    'moderate_business',
    'verify',
    'block_users',
    'manage_businesses',
    'manage_promos',
    'manage_codes',
    'manage_tariffs',
    'manage_synqre',
    'view_analytics',
    'manage_content',
    'view_complaints'
  ) then
    raise exception 'Неизвестное разрешение';
  end if;

  if p_on is null then
    raise exception 'Не указано состояние разрешения';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user::text));
  if (select role from public.profiles where id = p_user) is distinct from 'ADMIN' then
    raise exception 'Права настраиваются только у администраторов';
  end if;

  if p_on then
    insert into public.admin_permissions(user_id, perm)
    values (p_user, p_perm)
    on conflict do nothing;
  else
    delete from public.admin_permissions
    where user_id = p_user and perm = p_perm;
  end if;

  perform public.log_admin('Право ' || p_perm || ' ' ||
    case when p_on then 'выдано' else 'снято' end || ': ' || p_user::text);
end;
$$;
