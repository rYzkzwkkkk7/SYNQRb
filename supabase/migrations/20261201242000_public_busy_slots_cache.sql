-- Replace the SECURITY DEFINER availability view with a public-safe cache table.
-- The table contains only synthetic slot IDs and occupied time ranges.
drop view if exists public.public_busy_slots;

create table if not exists public.public_busy_slots (
  id uuid primary key,
  business_id uuid not null,
  employee_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  constraint public_busy_slots_valid_range check (ends_at > starts_at)
);

alter table public.public_busy_slots enable row level security;
revoke all on public.public_busy_slots from public, anon, authenticated;
grant select on public.public_busy_slots to anon, authenticated;

drop policy if exists public_busy_slots_read on public.public_busy_slots;
create policy public_busy_slots_read on public.public_busy_slots
for select to anon, authenticated
using (ends_at > now());

create or replace function public.sync_public_busy_slot_from_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  slot_id uuid;
begin
  if tg_op in ('UPDATE','DELETE') then
    slot_id := md5(
      old.business_id::text || ':' ||
      coalesce(old.employee_id::text, '') || ':' ||
      old.starts_at::text || ':' ||
      old.ends_at::text
    )::uuid;
    delete from public.public_busy_slots where id=slot_id;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.status in ('pending','confirmed')
     and new.ends_at > now()
     and exists (
       select 1 from public.businesses b
       where b.id=new.business_id and b.status='approved'
     ) then
    slot_id := md5(
      new.business_id::text || ':' ||
      coalesce(new.employee_id::text, '') || ':' ||
      new.starts_at::text || ':' ||
      new.ends_at::text
    )::uuid;
    insert into public.public_busy_slots(id,business_id,employee_id,starts_at,ends_at)
    values (slot_id,new.business_id,new.employee_id,new.starts_at,new.ends_at)
    on conflict (id) do update set
      business_id=excluded.business_id,
      employee_id=excluded.employee_id,
      starts_at=excluded.starts_at,
      ends_at=excluded.ends_at;
  end if;

  return new;
end;
$function$;

create or replace function public.sync_public_busy_slots_from_business()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if tg_op='DELETE' then
    delete from public.public_busy_slots where business_id=old.id;
    return old;
  end if;

  if new.status <> 'approved' then
    delete from public.public_busy_slots where business_id=new.id;
    return new;
  end if;

  insert into public.public_busy_slots(id,business_id,employee_id,starts_at,ends_at)
  select
    md5(
      bk.business_id::text || ':' ||
      coalesce(bk.employee_id::text, '') || ':' ||
      bk.starts_at::text || ':' ||
      bk.ends_at::text
    )::uuid,
    bk.business_id,bk.employee_id,bk.starts_at,bk.ends_at
  from public.bookings bk
  where bk.business_id=new.id
    and bk.status in ('pending','confirmed')
    and bk.ends_at > now()
  on conflict (id) do update set
    business_id=excluded.business_id,
    employee_id=excluded.employee_id,
    starts_at=excluded.starts_at,
    ends_at=excluded.ends_at;

  return new;
end;
$function$;

drop trigger if exists public_busy_slots_booking_sync_t on public.bookings;
create trigger public_busy_slots_booking_sync_t
after insert or update or delete on public.bookings
for each row execute function public.sync_public_busy_slot_from_booking();

drop trigger if exists public_busy_slots_business_sync_t on public.businesses;
create trigger public_busy_slots_business_sync_t
after insert or update of status or delete on public.businesses
for each row execute function public.sync_public_busy_slots_from_business();

-- Populate the safe cache from current active bookings.
insert into public.public_busy_slots(id,business_id,employee_id,starts_at,ends_at)
select
  md5(
    bk.business_id::text || ':' ||
    coalesce(bk.employee_id::text, '') || ':' ||
    bk.starts_at::text || ':' ||
    bk.ends_at::text
  )::uuid,
  bk.business_id,bk.employee_id,bk.starts_at,bk.ends_at
from public.bookings bk
join public.businesses b on b.id=bk.business_id
where bk.status in ('pending','confirmed')
  and bk.ends_at > now()
  and b.status='approved'
on conflict (id) do update set
  business_id=excluded.business_id,
  employee_id=excluded.employee_id,
  starts_at=excluded.starts_at,
  ends_at=excluded.ends_at;

revoke execute on function public.sync_public_busy_slot_from_booking() from public, anon, authenticated;
revoke execute on function public.sync_public_busy_slots_from_business() from public, anon, authenticated;
notify pgrst, 'reload schema';
