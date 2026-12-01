-- A delegated CLUSTER manager may manage member businesses but cannot remove
-- the business owned by the CLUSTER founder.
drop policy if exists business_group_members_delete on public.business_group_members;
create policy business_group_members_delete on public.business_group_members
for delete to authenticated
using (
  exists (
    select 1 from public.business_groups g
    where g.id = business_group_members.group_id
      and g.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.businesses b
    where b.id = business_group_members.business_id
      and b.owner_id = (select auth.uid())
  )
  or (
    exists (
      select 1 from public.business_group_staff s
      where s.group_id = business_group_members.group_id
        and s.user_id = (select auth.uid())
        and s.role = 'manager'
        and s.status = 'active'
    )
    and not exists (
      select 1
      from public.business_groups g
      join public.businesses b on b.id = business_group_members.business_id
      where g.id = business_group_members.group_id
        and b.owner_id = g.owner_id
    )
  )
);
