-- Consolidate equivalent RLS access paths without changing who may read or write rows.

-- Bookings: one policy per operation, with client, business-member and analytics access combined.
drop policy if exists bk_sel on public.bookings;
drop policy if exists bk_staff on public.bookings;
create policy bk_sel on public.bookings for select to authenticated
using (client_id = (select auth.uid()) or public.is_member(business_id) or public.has_perm('view_analytics'));

drop policy if exists bk_biz on public.bookings;
drop policy if exists bk_cli on public.bookings;
drop policy if exists bk_upd on public.bookings;
create policy bk_upd on public.bookings for update to authenticated
using (
  (client_id = (select auth.uid()) and status = any(array['pending','confirmed']::text[]))
  or public.is_member(business_id)
)
with check (
  (client_id = (select auth.uid()) and status = any(array['pending','cancelled']::text[]))
  or public.is_member(business_id)
);

-- Categories are public to read; admin permissions apply only to mutations.
drop policy if exists admin_manage on public.business_categories;
drop policy if exists category_ins on public.business_categories;
drop policy if exists category_upd on public.business_categories;
drop policy if exists category_del on public.business_categories;
create policy category_ins on public.business_categories for insert to authenticated
with check (public.has_perm('manage_businesses') or public.has_perm('manage_content'));
create policy category_upd on public.business_categories for update to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('manage_content'))
with check (public.has_perm('manage_businesses') or public.has_perm('manage_content'));
create policy category_del on public.business_categories for delete to authenticated
using (public.has_perm('manage_businesses') or public.has_perm('manage_content'));

-- Business members: combine own/member/admin reads; keep admin writes separate.
drop policy if exists business_members_admin_manage on public.business_members;
drop policy if exists business_members_admin_read on public.business_members;
drop policy if exists m_sel on public.business_members;
drop policy if exists m_ins on public.business_members;
drop policy if exists m_upd on public.business_members;
drop policy if exists m_del on public.business_members;
create policy m_sel on public.business_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy m_ins on public.business_members for insert to authenticated
with check (public.has_perm('manage_businesses'));
create policy m_upd on public.business_members for update to authenticated
using (public.has_perm('manage_businesses')) with check (public.has_perm('manage_businesses'));
create policy m_del on public.business_members for delete to authenticated
using (public.has_perm('manage_businesses'));

-- Businesses: combine public/owner/member access and permission-scoped staff access.
drop policy if exists biz_staff on public.businesses;
drop policy if exists b_sel on public.businesses;
create policy b_sel on public.businesses for select to public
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

-- Employee/service relationships: one public read path and permission-scoped write paths.
drop policy if exists employee_services_admin_manage on public.employee_services;
drop policy if exists es_all on public.employee_services;
drop policy if exists es_sel on public.employee_services;
drop policy if exists es_ins on public.employee_services;
drop policy if exists es_upd on public.employee_services;
drop policy if exists es_del on public.employee_services;
create policy es_sel on public.employee_services for select to public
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
create policy es_ins on public.employee_services for insert to authenticated
with check (
  exists (select 1 from public.employees e where e.id = employee_services.employee_id
    and (public.is_member(e.business_id) or public.has_perm('manage_businesses')))
);
create policy es_upd on public.employee_services for update to authenticated
using (
  exists (select 1 from public.employees e where e.id = employee_services.employee_id
    and (public.is_member(e.business_id) or public.has_perm('manage_businesses')))
)
with check (
  exists (select 1 from public.employees e where e.id = employee_services.employee_id
    and (public.is_member(e.business_id) or public.has_perm('manage_businesses')))
);
create policy es_del on public.employee_services for delete to authenticated
using (
  exists (select 1 from public.employees e where e.id = employee_services.employee_id
    and (public.is_member(e.business_id) or public.has_perm('manage_businesses')))
);

-- Employees: public approved-business reads; members/admins can manage.
drop policy if exists em_all on public.employees;
drop policy if exists employees_admin_manage on public.employees;
drop policy if exists employees_admin_read on public.employees;
drop policy if exists em_sel on public.employees;
drop policy if exists em_ins on public.employees;
drop policy if exists em_upd on public.employees;
drop policy if exists em_del on public.employees;
create policy em_sel on public.employees for select to public
using (
  exists (select 1 from public.businesses b where b.id = employees.business_id and b.status = 'approved')
  or public.is_member(business_id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);
create policy em_ins on public.employees for insert to authenticated
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy em_upd on public.employees for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'))
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy em_del on public.employees for delete to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'));

-- Services: public approved-business reads; members/admins can manage.
drop policy if exists sv_all on public.services;
drop policy if exists services_admin_manage on public.services;
drop policy if exists services_admin_read on public.services;
drop policy if exists sv_sel on public.services;
drop policy if exists sv_ins on public.services;
drop policy if exists sv_upd on public.services;
drop policy if exists sv_del on public.services;
create policy sv_sel on public.services for select to public
using (
  exists (select 1 from public.businesses b where b.id = services.business_id and b.status = 'approved')
  or public.is_member(business_id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);
create policy sv_ins on public.services for insert to authenticated
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy sv_upd on public.services for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'))
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy sv_del on public.services for delete to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'));

-- Working hours: public approved-business reads; members/admins can manage.
drop policy if exists wh_all on public.working_hours;
drop policy if exists working_hours_admin_manage on public.working_hours;
drop policy if exists working_hours_admin_read on public.working_hours;
drop policy if exists wh_sel on public.working_hours;
drop policy if exists wh_ins on public.working_hours;
drop policy if exists wh_upd on public.working_hours;
drop policy if exists wh_del on public.working_hours;
create policy wh_sel on public.working_hours for select to public
using (
  exists (select 1 from public.businesses b where b.id = working_hours.business_id and b.status = 'approved')
  or public.is_member(business_id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);
create policy wh_ins on public.working_hours for insert to authenticated
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy wh_upd on public.working_hours for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'))
with check (public.is_member(business_id) or public.has_perm('manage_businesses'));
create policy wh_del on public.working_hours for delete to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'));

-- Feedback: users read their own; complaint staff can read/update all.
drop policy if exists admin_all on public.feedback;
drop policy if exists fb_sel on public.feedback;
drop policy if exists fb_ins on public.feedback;
drop policy if exists fb_upd on public.feedback;
create policy fb_sel on public.feedback for select to authenticated
using (user_id = (select auth.uid()) or public.has_perm('view_complaints'));
create policy fb_ins on public.feedback for insert to authenticated
with check (user_id = (select auth.uid()));
create policy fb_upd on public.feedback for update to authenticated
using (public.has_perm('view_complaints'))
with check (public.has_perm('view_complaints'));

-- Merge staff and self-read policies.
drop policy if exists page_views_admin_read on public.page_views;
drop policy if exists pv_sel on public.page_views;
create policy pv_sel on public.page_views for select to authenticated
using (public.is_member(business_id) or public.has_perm('view_analytics'));

drop policy if exists prof_staff on public.profiles;
drop policy if exists p_sel on public.profiles;
create policy p_sel on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.has_perm('block_users')
  or public.has_perm('manage_synqre')
  or public.has_perm('manage_codes')
);

drop policy if exists admin_all on public.promo_redemptions;
drop policy if exists pred_sel on public.promo_redemptions;
create policy pred_sel on public.promo_redemptions for select to authenticated
using (user_id = (select auth.uid()) or public.has_perm('manage_codes'));

drop policy if exists referrals_admin_read on public.referrals;
drop policy if exists rf_sel on public.referrals;
create policy rf_sel on public.referrals for select to authenticated
using (
  inviter = (select auth.uid())
  or invitee = (select auth.uid())
  or public.has_perm('view_analytics')
);

drop policy if exists sub_staff on public.subscriptions;
drop policy if exists sb_sel on public.subscriptions;
create policy sb_sel on public.subscriptions for select to authenticated
using (public.is_member(business_id) or public.has_perm('manage_tariffs'));

drop policy if exists led_staff on public.synqre_ledger;
drop policy if exists sl_sel on public.synqre_ledger;
create policy sl_sel on public.synqre_ledger for select to authenticated
using (user_id = (select auth.uid()) or public.has_perm('manage_synqre'));

-- Promotions: merge business-member and promotion-admin access without overlapping policies.
drop policy if exists admin_all on public.promotions;
drop policy if exists pr_sel on public.promotions;
drop policy if exists pr_ins on public.promotions;
drop policy if exists pr_upd on public.promotions;
drop policy if exists pr_del on public.promotions;
create policy pr_sel on public.promotions for select to public
using (
  public.is_member(business_id)
  or public.has_perm('manage_promos')
  or (
    status = 'active'
    and current_date >= starts_on
    and current_date <= ends_on
    and exists (select 1 from public.businesses b where b.id = promotions.business_id and b.status = 'approved')
  )
);
create policy pr_ins on public.promotions for insert to authenticated
with check (public.is_member(business_id) or public.has_perm('manage_promos'));
create policy pr_upd on public.promotions for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_promos'))
with check (public.is_member(business_id) or public.has_perm('manage_promos'));
create policy pr_del on public.promotions for delete to authenticated
using (public.is_member(business_id) or public.has_perm('manage_promos'));

-- Reviews are public only for approved businesses; owners and authorized moderators can inspect their own/unpublished records.
drop policy if exists rv_sel on public.reviews;
create policy rv_sel on public.reviews for select to public
using (
  exists (
    select 1 from public.businesses b
    where b.id = reviews.business_id and b.status = 'approved'
  )
  or public.is_member(business_id)
  or public.has_perm('view_analytics')
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);

-- Plan and reward rule catalogs are public to read; staff only need update access.
drop policy if exists admin_all on public.subscription_plans;
drop policy if exists plan_upd on public.subscription_plans;
create policy plan_upd on public.subscription_plans for update to authenticated
using (public.has_perm('manage_tariffs'))
with check (public.has_perm('manage_tariffs'));

drop policy if exists admin_all on public.synqre_rules;
drop policy if exists rules_upd on public.synqre_rules;
create policy rules_upd on public.synqre_rules for update to authenticated
using (public.has_perm('manage_synqre'))
with check (public.has_perm('manage_synqre'));
