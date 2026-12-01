-- Restrict booking event visibility and CLUSTER membership visibility.
-- Keep public availability functional while avoiding exposure of real booking IDs.

drop policy if exists be_sel on public.booking_events;
create policy be_sel on public.booking_events
for select to authenticated
using (
  exists (
    select 1
    from public.bookings b
    where b.id = booking_events.booking_id
      and (
        b.client_id = (select auth.uid())
        or public.is_member(b.business_id)
        or public.has_perm('view_analytics')
      )
  )
);

drop policy if exists business_group_members_read on public.business_group_members;
create policy business_group_members_read on public.business_group_members
for select to authenticated
using (
  exists (
    select 1
    from public.business_groups g
    where g.id = business_group_members.group_id
      and g.owner_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.businesses b
    where b.id = business_group_members.business_id
      and b.owner_id = (select auth.uid())
  )
);

-- Upsert/replacement support for a user's own media folder.
drop policy if exists media_update on storage.objects;
create policy media_update on storage.objects
for update to authenticated
using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not public.is_blocked()
)
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not public.is_blocked()
);
