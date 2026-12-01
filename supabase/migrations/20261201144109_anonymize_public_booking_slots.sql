-- Public availability must expose occupied time slots, not real booking identifiers.
create or replace function public.public_busy()
returns table(id uuid, business_id uuid, employee_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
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
  where bk.status in ('pending', 'confirmed')
    and bk.ends_at > now()
    and b.status = 'approved';
$$;
