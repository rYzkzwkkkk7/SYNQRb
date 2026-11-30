-- Replace broad administrator-wide table writes with explicit permissions.
drop policy if exists admin_all on public.business_members;
drop policy if exists business_members_admin_read on public.business_members;
drop policy if exists business_members_admin_manage on public.business_members;
create policy business_members_admin_read
  on public.business_members for select to authenticated
  using (public.is_admin());
create policy business_members_admin_manage
  on public.business_members for all to authenticated
  using (public.has_perm('manage_businesses'))
  with check (public.has_perm('manage_businesses'));

drop policy if exists admin_all on public.employee_services;
drop policy if exists employee_services_admin_manage on public.employee_services;
create policy employee_services_admin_manage
  on public.employee_services for all to authenticated
  using (public.has_perm('manage_businesses'))
  with check (public.has_perm('manage_businesses'));

drop policy if exists admin_all on public.employees;
drop policy if exists employees_admin_read on public.employees;
drop policy if exists employees_admin_manage on public.employees;
create policy employees_admin_read
  on public.employees for select to authenticated
  using (public.is_admin());
create policy employees_admin_manage
  on public.employees for all to authenticated
  using (public.has_perm('manage_businesses'))
  with check (public.has_perm('manage_businesses'));

drop policy if exists admin_all on public.services;
drop policy if exists services_admin_read on public.services;
drop policy if exists services_admin_manage on public.services;
create policy services_admin_read
  on public.services for select to authenticated
  using (public.is_admin());
create policy services_admin_manage
  on public.services for all to authenticated
  using (public.has_perm('manage_businesses'))
  with check (public.has_perm('manage_businesses'));

drop policy if exists admin_all on public.working_hours;
drop policy if exists working_hours_admin_read on public.working_hours;
drop policy if exists working_hours_admin_manage on public.working_hours;
create policy working_hours_admin_read
  on public.working_hours for select to authenticated
  using (public.is_admin());
create policy working_hours_admin_manage
  on public.working_hours for all to authenticated
  using (public.has_perm('manage_businesses'))
  with check (public.has_perm('manage_businesses'));

drop policy if exists admin_all on public.favorites;
drop policy if exists admin_all on public.notifications;

drop policy if exists admin_all on public.page_views;
drop policy if exists page_views_admin_read on public.page_views;
create policy page_views_admin_read
  on public.page_views for select to authenticated
  using (public.is_admin());

drop policy if exists admin_all on public.referrals;
drop policy if exists referrals_admin_read on public.referrals;
create policy referrals_admin_read
  on public.referrals for select to authenticated
  using (public.is_admin());

drop policy if exists admin_all on public.synqre_perks;
