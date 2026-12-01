-- Direct profile reads are self-only. Admin interfaces use the narrowly scoped
-- admin_user_directory() RPC below, which never returns phone, Telegram ID,
-- city, avatar, or referral code for other users.
drop policy if exists p_sel on public.profiles;
create policy p_sel on public.profiles
for select to authenticated
using (id = (select auth.uid()));

create or replace function public.admin_user_directory()
returns table(id uuid, full_name text, email text, role text)
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  can_manage_users boolean := public.has_perm('block_users');
begin
  if auth.uid() is null then
    return;
  end if;

  if not (
    can_manage_users
    or public.has_perm('manage_synqre')
    or public.has_perm('manage_codes')
  ) then
    return;
  end if;

  return query
  select p.id,
         p.full_name,
         case when can_manage_users then p.email else null end,
         p.role
  from public.profiles p
  order by p.created_at desc;
end;
$function$;

revoke all on function public.admin_user_directory() from public, anon;
grant execute on function public.admin_user_directory() to authenticated;
