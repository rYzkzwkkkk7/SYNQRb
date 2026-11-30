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
