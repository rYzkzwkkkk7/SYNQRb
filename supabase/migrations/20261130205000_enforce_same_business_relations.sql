drop policy if exists es_ins on public.employee_services;
create policy es_ins on public.employee_services
for insert to authenticated
with check (
  exists (
    select 1
    from public.employees e
    join public.services s on s.id = employee_services.service_id
      and s.business_id = e.business_id
    where e.id = employee_services.employee_id
      and (public.is_member(e.business_id) or public.has_perm('manage_businesses'))
  )
);

drop policy if exists es_upd on public.employee_services;
create policy es_upd on public.employee_services
for update to authenticated
using (
  exists (
    select 1 from public.employees e
    where e.id = employee_services.employee_id
      and (public.is_member(e.business_id) or public.has_perm('manage_businesses'))
  )
)
with check (
  exists (
    select 1
    from public.employees e
    join public.services s on s.id = employee_services.service_id
      and s.business_id = e.business_id
    where e.id = employee_services.employee_id
      and (public.is_member(e.business_id) or public.has_perm('manage_businesses'))
  )
);

drop policy if exists wh_ins on public.working_hours;
create policy wh_ins on public.working_hours
for insert to authenticated
with check (
  (public.is_member(business_id) or public.has_perm('manage_businesses'))
  and (
    employee_id is null
    or exists (
      select 1 from public.employees e
      where e.id = working_hours.employee_id
        and e.business_id = working_hours.business_id
    )
  )
);

drop policy if exists wh_upd on public.working_hours;
create policy wh_upd on public.working_hours
for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_businesses'))
with check (
  (public.is_member(business_id) or public.has_perm('manage_businesses'))
  and (
    employee_id is null
    or exists (
      select 1 from public.employees e
      where e.id = working_hours.employee_id
        and e.business_id = working_hours.business_id
    )
  )
);

drop policy if exists pr_ins on public.promotions;
create policy pr_ins on public.promotions
for insert to authenticated
with check (
  (public.is_member(business_id) or public.has_perm('manage_promos'))
  and (
    service_id is null
    or exists (
      select 1 from public.services s
      where s.id = promotions.service_id
        and s.business_id = promotions.business_id
    )
  )
);

drop policy if exists pr_upd on public.promotions;
create policy pr_upd on public.promotions
for update to authenticated
using (public.is_member(business_id) or public.has_perm('manage_promos'))
with check (
  (public.is_member(business_id) or public.has_perm('manage_promos'))
  and (
    service_id is null
    or exists (
      select 1 from public.services s
      where s.id = promotions.service_id
        and s.business_id = promotions.business_id
    )
  )
);