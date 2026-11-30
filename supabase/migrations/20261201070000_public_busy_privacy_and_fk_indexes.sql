-- Do not expose internal booking UUIDs through the public availability RPC.
-- The client creates a local synthetic key from the public slot fields instead.
create or replace function public.public_busy()
returns table(id uuid, business_id uuid, employee_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = public
as $function$
  select null::uuid, bk.business_id, bk.employee_id, bk.starts_at, bk.ends_at
  from public.bookings bk
  join public.businesses b on b.id = bk.business_id
  where bk.status in ('pending', 'confirmed')
    and bk.ends_at > now()
    and b.status = 'approved';
$function$;

revoke all on function public.public_busy() from public;
grant execute on function public.public_busy() to anon, authenticated;

-- Cover foreign-key lookups that Supabase's Performance Advisor identified.
create index if not exists bookings_employee_id_idx on public.bookings (employee_id);
create index if not exists bookings_service_id_idx on public.bookings (service_id);
create index if not exists business_members_user_id_idx on public.business_members (user_id);
create index if not exists businesses_category_id_idx on public.businesses (category_id);
create index if not exists employee_services_service_id_idx on public.employee_services (service_id);
create index if not exists employees_business_id_idx on public.employees (business_id);
create index if not exists favorites_business_id_idx on public.favorites (business_id);
create index if not exists promo_redemptions_user_id_idx on public.promo_redemptions (user_id);
create index if not exists promotions_service_id_idx on public.promotions (service_id);
create index if not exists reviews_business_id_idx on public.reviews (business_id);
create index if not exists reviews_client_id_idx on public.reviews (client_id);
create index if not exists user_blocks_blocked_by_idx on public.user_blocks (blocked_by);
create index if not exists working_hours_business_id_idx on public.working_hours (business_id);
create index if not exists working_hours_employee_id_idx on public.working_hours (employee_id);
