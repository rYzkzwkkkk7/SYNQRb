-- User moderators need only a per-user booking count, not appointment-level data.
-- Analytics admins can see booking summaries, but never client identifiers.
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
begin
  if auth.uid() is null or not public.has_perm('view_analytics') then
    return;
  end if;

  return query
  select b.id,
         b.business_id,
         b.service_id,
         null::uuid,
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

create or replace function public.admin_user_booking_counts()
returns table(client_id uuid, booking_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $function$
begin
  if auth.uid() is null or not public.has_perm('block_users') then
    return;
  end if;

  return query
  select b.client_id, count(*)::bigint
  from public.bookings b
  group by b.client_id;
end;
$function$;

revoke all on function public.admin_user_booking_counts() from public, anon;
grant execute on function public.admin_user_booking_counts() to authenticated;
