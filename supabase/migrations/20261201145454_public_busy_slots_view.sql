-- Expose only anonymized occupied time slots through a read-only view.
-- This replaces the SECURITY DEFINER RPC from the public API.
create or replace view public.public_busy_slots
with (security_barrier = true, security_invoker = false)
as
select
  md5(
    bk.business_id::text || ':' ||
    coalesce(bk.employee_id::text, '') || ':' ||
    bk.starts_at::text || ':' ||
    bk.ends_at::text
  )::uuid as id,
  bk.business_id,
  bk.employee_id,
  bk.starts_at,
  bk.ends_at
from public.bookings bk
join public.businesses b on b.id = bk.business_id
where bk.status in ('pending','confirmed')
  and bk.ends_at > now()
  and b.status = 'approved';

grant select on public.public_busy_slots to anon, authenticated;
revoke execute on function public.public_busy() from public, anon, authenticated;

comment on view public.public_busy_slots is
'Public-safe availability feed: anonymized slot id and occupied time only; no client or booking identifiers.';
