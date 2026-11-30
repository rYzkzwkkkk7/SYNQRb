-- Limit administrative reads to the permissions already defined in SYNQR.
-- OWNER remains unrestricted because has_perm() returns true for OWNER.

drop policy if exists prof_staff on public.profiles;
create policy prof_staff on public.profiles for select to authenticated
using (public.has_perm('block_users') or public.has_perm('manage_synqre') or public.has_perm('manage_codes') or public.has_perm('view_analytics'));

drop policy if exists bk_staff on public.bookings;
create policy bk_staff on public.bookings for select to authenticated
using (public.has_perm('view_analytics'));

drop policy if exists biz_staff on public.businesses;
create policy biz_staff on public.businesses for select to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('moderate_business') or public.has_perm('verify') or public.has_perm('view_analytics') or public.has_perm('manage_tariffs') or public.has_perm('manage_promos') or public.has_perm('block_users') or public.has_perm('manage_content'));

drop policy if exists log_staff on public.admin_logs;
create policy log_staff on public.admin_logs for select to authenticated
using (public.has_perm('view_analytics') or public.has_perm('manage_content'));

drop policy if exists log_ins on public.admin_logs;
create policy log_ins on public.admin_logs for insert to authenticated
with check (public.has_perm('manage_businesses') or public.has_perm('manage_content'));

drop policy if exists page_views_admin_read on public.page_views;
create policy page_views_admin_read on public.page_views for select to authenticated
using (public.has_perm('view_analytics'));

drop policy if exists referrals_admin_read on public.referrals;
create policy referrals_admin_read on public.referrals for select to authenticated
using (public.has_perm('view_analytics'));

drop policy if exists business_members_admin_read on public.business_members;
create policy business_members_admin_read on public.business_members for select to authenticated
using (public.has_perm('manage_businesses'));

drop policy if exists employees_admin_read on public.employees;
create policy employees_admin_read on public.employees for select to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('moderate_business') or public.has_perm('verify'));

drop policy if exists services_admin_read on public.services;
create policy services_admin_read on public.services for select to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('moderate_business') or public.has_perm('verify'));

drop policy if exists working_hours_admin_read on public.working_hours;
create policy working_hours_admin_read on public.working_hours for select to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('moderate_business') or public.has_perm('verify'));

drop policy if exists admin_all on public.feedback;
create policy admin_all on public.feedback for all to authenticated
using (public.has_perm('view_complaints')) with check (public.has_perm('view_complaints'));

drop policy if exists admin_all on public.promo_codes;
create policy admin_all on public.promo_codes for all to authenticated
using (public.has_perm('manage_codes')) with check (public.has_perm('manage_codes'));

drop policy if exists admin_all on public.promo_redemptions;
create policy admin_all on public.promo_redemptions for all to authenticated
using (public.has_perm('manage_codes')) with check (public.has_perm('manage_codes'));

drop policy if exists admin_all on public.promotions;
create policy admin_all on public.promotions for all to authenticated
using (public.has_perm('manage_promos')) with check (public.has_perm('manage_promos'));

drop policy if exists admin_all on public.subscription_plans;
create policy admin_all on public.subscription_plans for all to authenticated
using (public.has_perm('manage_tariffs')) with check (public.has_perm('manage_tariffs'));

drop policy if exists admin_all on public.synqre_rules;
create policy admin_all on public.synqre_rules for all to authenticated
using (public.has_perm('manage_synqre')) with check (public.has_perm('manage_synqre'));
