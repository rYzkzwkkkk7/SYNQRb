-- Split public catalogue reads from authenticated membership/admin checks.
-- Anonymous clients can only read approved/public catalogue records; all writes
-- remain authenticated and are additionally guarded by RLS policies.


-- Public visitors need read-only access to approved business catalogue data.
drop policy if exists em_sel on public.employees;
drop policy if exists em_sel_public on public.employees;
create policy em_sel_public on public.employees
for select to anon
using (exists (select 1 from public.businesses b where b.id = employees.business_id and b.status = 'approved'));
drop policy if exists em_sel_authenticated on public.employees;
create policy em_sel_authenticated on public.employees
for select to authenticated
using (
  exists (select 1 from public.businesses b where b.id = employees.business_id and b.status = 'approved')
  or public.is_member(business_id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);

drop policy if exists sv_sel on public.services;
drop policy if exists sv_sel_public on public.services;
create policy sv_sel_public on public.services
for select to anon
using (exists (select 1 from public.businesses b where b.id = services.business_id and b.status = 'approved'));
drop policy if exists sv_sel_authenticated on public.services;
create policy sv_sel_authenticated on public.services
for select to authenticated
using (
  exists (select 1 from public.businesses b where b.id = services.business_id and b.status = 'approved')
  or public.is_member(business_id)
  or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business')
  or public.has_perm('verify')
);

drop policy if exists es_sel on public.employee_services;
drop policy if exists es_sel_public on public.employee_services;
create policy es_sel_public on public.employee_services
for select to anon
using (exists (
  select 1 from public.employees e join public.businesses b on b.id=e.business_id
  where e.id=employee_services.employee_id and b.status='approved'
));
drop policy if exists es_sel_authenticated on public.employee_services;
create policy es_sel_authenticated on public.employee_services
for select to authenticated
using (exists (
  select 1 from public.employees e join public.businesses b on b.id=e.business_id
  where e.id=employee_services.employee_id and (
    b.status='approved' or public.is_member(b.id) or public.has_perm('manage_businesses')
    or public.has_perm('moderate_business') or public.has_perm('verify')
  )
));

drop policy if exists wh_sel on public.working_hours;
drop policy if exists wh_sel_public on public.working_hours;
create policy wh_sel_public on public.working_hours
for select to anon
using (exists (select 1 from public.businesses b where b.id=working_hours.business_id and b.status='approved'));
drop policy if exists wh_sel_authenticated on public.working_hours;
create policy wh_sel_authenticated on public.working_hours
for select to authenticated
using (
  exists (select 1 from public.businesses b where b.id=working_hours.business_id and b.status='approved')
  or public.is_member(business_id) or public.has_perm('manage_businesses')
  or public.has_perm('moderate_business') or public.has_perm('verify')
);

drop policy if exists rv_sel on public.reviews;
drop policy if exists rv_sel_public on public.reviews;
create policy rv_sel_public on public.reviews
for select to anon
using (exists (select 1 from public.businesses b where b.id=reviews.business_id and b.status='approved'));
drop policy if exists rv_sel_authenticated on public.reviews;
create policy rv_sel_authenticated on public.reviews
for select to authenticated
using (
  exists (select 1 from public.businesses b where b.id=reviews.business_id and b.status='approved')
  or public.is_member(business_id) or public.has_perm('view_analytics')
  or public.has_perm('manage_businesses') or public.has_perm('moderate_business') or public.has_perm('verify')
);

drop policy if exists pr_sel on public.promotions;
drop policy if exists pr_sel_public on public.promotions;
create policy pr_sel_public on public.promotions
for select to anon
using (
  status='active' and current_date between starts_on and ends_on
  and exists (select 1 from public.businesses b where b.id=promotions.business_id and b.status='approved')
);
drop policy if exists pr_sel_authenticated on public.promotions;
create policy pr_sel_authenticated on public.promotions
for select to authenticated
using (
  (status='active' and current_date between starts_on and ends_on
   and exists (select 1 from public.businesses b where b.id=promotions.business_id and b.status='approved'))
  or public.is_member(business_id) or public.has_perm('manage_promos')
);

-- Anonymous users must never write directly to application tables.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
