-- Keep public business discovery separate from authenticated membership/admin checks.
-- This allows anonymous visitors to view only approved businesses without exposing
-- authorization helper RPCs to the anon role.

drop policy if exists b_sel on public.businesses;
drop policy if exists b_sel_public on public.businesses;
drop policy if exists b_sel_authenticated on public.businesses;

create policy b_sel_public on public.businesses
for select to anon
using (status = 'approved');

create policy b_sel_authenticated on public.businesses
for select to authenticated
using (
  status = 'approved'
  or owner_id = (select auth.uid())
  or public.is_member(id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
  or public.has_perm('view_analytics')
  or public.has_perm('manage_tariffs')
  or public.has_perm('manage_promos')
  or public.has_perm('block_users')
  or public.has_perm('manage_content')
);

revoke execute on function public.has_perm(text) from public, anon;
revoke execute on function public.is_member(uuid) from public, anon;
grant execute on function public.has_perm(text) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
