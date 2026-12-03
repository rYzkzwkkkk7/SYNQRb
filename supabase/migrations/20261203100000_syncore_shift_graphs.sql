-- SYNCORE shift graph: per-employee, per-day attendance and shift payout status.
-- This migration is intentionally additive. Apply only after the owner approves the production DB change.

create table if not exists public.syncore_shift_days (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  shift_date date not null,
  status text not null default 'unpaid' check (status in ('paid','unpaid','absent')),
  updated_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, employee_id, shift_date)
);

create index if not exists syncore_shift_days_business_date_idx
  on public.syncore_shift_days(business_id, shift_date);

create or replace function public.syncore_validate_shift_day()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $shift$
begin
  if not exists (
    select 1
    from public.employees e
    where e.id = new.employee_id
      and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$shift$;

drop trigger if exists syncore_shift_day_validate on public.syncore_shift_days;
create trigger syncore_shift_day_validate
before insert or update on public.syncore_shift_days
for each row execute function public.syncore_validate_shift_day();

alter table public.syncore_shift_days enable row level security;

-- Upsert needs SELECT + INSERT + UPDATE privileges; all rows remain scoped by SYNCORE permissions.
grant select, insert, update on public.syncore_shift_days to authenticated;

drop policy if exists syncore_shift_days_read on public.syncore_shift_days;
create policy syncore_shift_days_read
on public.syncore_shift_days
for select to authenticated
using (public.syncore_has_permission(business_id, 'schedule.view'));

drop policy if exists syncore_shift_days_insert on public.syncore_shift_days;
create policy syncore_shift_days_insert
on public.syncore_shift_days
for insert to authenticated
with check (
  public.syncore_has_permission(business_id, 'schedule.manage')
  and updated_by = (select auth.uid())
);

drop policy if exists syncore_shift_days_update on public.syncore_shift_days;
create policy syncore_shift_days_update
on public.syncore_shift_days
for update to authenticated
using (public.syncore_has_permission(business_id, 'schedule.manage'))
with check (
  public.syncore_has_permission(business_id, 'schedule.manage')
  and updated_by = (select auth.uid())
);

-- Trigger-only helper must never be callable directly from the Data API.
revoke all on function public.syncore_validate_shift_day() from public, anon, authenticated;
