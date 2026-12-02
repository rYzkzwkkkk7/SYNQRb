drop policy if exists member_profiles_public_read on public.member_profiles;
drop policy if exists member_profiles_public_read_anon on public.member_profiles;
drop policy if exists member_profiles_authenticated_read on public.member_profiles;
create policy member_profiles_public_read_anon on public.member_profiles
  for select to anon using (visibility='public');
create policy member_profiles_authenticated_read on public.member_profiles
  for select to authenticated using (
    visibility='public' or user_id=(select auth.uid()) or (select public.has_perm('block_users'))
  );