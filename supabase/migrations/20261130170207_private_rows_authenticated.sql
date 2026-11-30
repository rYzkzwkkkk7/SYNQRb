-- Keep account-private rows behind authenticated sessions and narrow privileged reads.
drop policy if exists ap_sel on public.admin_permissions;
create policy ap_sel on public.admin_permissions for select to authenticated
using (user_id = (select auth.uid()) or public.my_role() = 'OWNER');
alter policy be_sel on public.booking_events to authenticated;
alter policy bk_biz on public.bookings to authenticated;
alter policy bk_cli on public.bookings to authenticated;
alter policy bk_ins on public.bookings to authenticated;
alter policy bk_sel on public.bookings to authenticated;
alter policy m_sel on public.business_members to authenticated;
alter policy b_ins on public.businesses to authenticated;
alter policy b_upd on public.businesses to authenticated;
alter policy es_all on public.employee_services to authenticated;
alter policy em_all on public.employees to authenticated;
alter policy fv_all on public.favorites to authenticated;
alter policy fb_ins on public.feedback to authenticated;
alter policy fb_sel on public.feedback to authenticated;
alter policy nt_all on public.notifications to authenticated;
alter policy pv_sel on public.page_views to authenticated;
alter policy p_sel on public.profiles to authenticated;
alter policy p_upd on public.profiles to authenticated;
alter policy pred_sel on public.promo_redemptions to authenticated;
alter policy pr_del on public.promotions to authenticated;
alter policy pr_ins on public.promotions to authenticated;
alter policy pr_upd on public.promotions to authenticated;
alter policy rf_sel on public.referrals to authenticated;
alter policy rv_ins on public.reviews to authenticated;
alter policy sv_all on public.services to authenticated;
alter policy sb_sel on public.subscriptions to authenticated;
alter policy sl_sel on public.synqre_ledger to authenticated;
alter policy sk_sel on public.synqre_perks to authenticated;
alter policy ub_sel on public.user_blocks to authenticated;
alter policy vr_ins on public.verification_requests to authenticated;
alter policy vr_sel on public.verification_requests to authenticated;
alter policy wh_all on public.working_hours to authenticated;

-- Only the existing permission for tariff management grants access to all subscriptions.
drop policy if exists sub_staff on public.subscriptions;
create policy sub_staff on public.subscriptions
  for select to authenticated
  using (public.has_perm('manage_tariffs'));

-- Public users can see employee/service mappings only for approved businesses.
-- Assigned moderators and verifiers can inspect pending businesses.
drop policy if exists es_sel on public.employee_services;
create policy es_sel on public.employee_services
  for select to public
  using (
    exists (
      select 1
      from public.employees e
      join public.businesses b on b.id = e.business_id
      where e.id = employee_services.employee_id
        and (
          b.status = 'approved'
          or public.is_member(b.id)
          or public.has_perm('manage_businesses')
          or public.has_perm('moderate_business')
          or public.has_perm('verify')
        )
    )
  );

alter policy led_staff on public.synqre_ledger to authenticated;
