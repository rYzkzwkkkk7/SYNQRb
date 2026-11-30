-- Keep administrative reads separate from write permissions.
drop policy if exists admin_all on public.business_categories;
drop policy if exists admin_manage on public.business_categories;
create policy admin_manage
  on public.business_categories
  for all
  to authenticated
  using (public.has_perm('manage_businesses') or public.has_perm('manage_content'))
  with check (public.has_perm('manage_businesses') or public.has_perm('manage_content'));

-- Admins can read reviews through the public read policy, but cannot alter or delete them directly.
drop policy if exists admin_all on public.reviews;
