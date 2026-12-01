-- Analytics and user-moderation admins need booking metrics, not client contact details.
drop policy if exists bk_sel on public.bookings;
drop policy if exists bk_staff on public.bookings;
create policy bk_sel on public.bookings
for select to authenticated
using (
  client_id = (select auth.uid())
  or public.is_member(business_id)
);

create or replace function public.admin_booking_directory()
returns table(
  id uuid,
  business_id uuid,
  service_id uuid,
  client_id uuid,
  svc_name text,
  price_rub integer,
  duration_min integer,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  can_link_clients boolean := public.has_perm('block_users');
begin
  if auth.uid() is null then
    return;
  end if;

  if not (public.has_perm('view_analytics') or can_link_clients) then
    return;
  end if;

  return query
  select b.id,
         b.business_id,
         b.service_id,
         case when can_link_clients then b.client_id else null::uuid end,
         b.svc_name,
         b.price_rub,
         b.duration_min,
         b.starts_at,
         b.ends_at,
         b.status,
         b.created_at
  from public.bookings b
  order by b.starts_at desc;
end;
$function$;

revoke all on function public.admin_booking_directory() from public, anon;
grant execute on function public.admin_booking_directory() to authenticated;
