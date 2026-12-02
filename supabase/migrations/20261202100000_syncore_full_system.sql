-- SYNCORE full management foundation.
-- New tables are isolated from legacy business_members to avoid inheriting broad legacy access.
-- Apply only through the reviewed deployment process.

create table if not exists public.syncore_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  employee_id uuid references public.employees(id) on delete set null,
  role text not null default 'specialist' check (role in ('manager','accountant','scheduler','specialist')),
  permissions text[] not null default '{}',
  status text not null default 'active' check (status in ('active','suspended')),
  invited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id,user_id)
);
create index if not exists syncore_members_user_idx on public.syncore_members(user_id,status);
create index if not exists syncore_members_business_idx on public.syncore_members(business_id,status);

create table if not exists public.syncore_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null,
  role text not null check (role in ('manager','accountant','scheduler','specialist')),
  employee_id uuid references public.employees(id) on delete set null,
  permissions text[] not null default '{}',
  token_hash text not null unique,
  created_by uuid not null references public.profiles(id),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists syncore_invites_business_idx on public.syncore_invites(business_id,created_at desc);
create unique index if not exists syncore_invites_pending_email_idx
  on public.syncore_invites(business_id,email) where accepted_at is null;

create table if not exists public.syncore_finance_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('income','expense')),
  category text not null,
  amount numeric(14,2) not null check (amount > 0),
  description text,
  occurred_on date not null default current_date,
  employee_id uuid references public.employees(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists syncore_finance_business_date_idx on public.syncore_finance_entries(business_id,occurred_on desc);

create table if not exists public.syncore_debts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  direction text not null check (direction in ('receivable','payable')),
  counterparty text not null,
  amount numeric(14,2) not null check (amount > 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0 and paid_amount <= amount),
  due_date date,
  status text not null default 'open' check (status in ('open','partial','paid','cancelled')),
  note text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists syncore_debts_business_due_idx on public.syncore_debts(business_id,due_date);

create table if not exists public.syncore_payroll_periods (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'draft' check (status in ('draft','approved','closed')),
  note text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index if not exists syncore_payroll_periods_business_idx on public.syncore_payroll_periods(business_id,starts_on desc);

create table if not exists public.syncore_payroll_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  period_id uuid not null references public.syncore_payroll_periods(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete restrict,
  base_amount numeric(14,2) not null default 0 check (base_amount >= 0),
  commission_amount numeric(14,2) not null default 0 check (commission_amount >= 0),
  bonus_amount numeric(14,2) not null default 0 check (bonus_amount >= 0),
  deduction_amount numeric(14,2) not null default 0 check (deduction_amount >= 0),
  calculated_amount numeric(14,2) not null default 0 check (calculated_amount >= 0),
  note text,
  created_at timestamptz not null default now(),
  unique(period_id,employee_id)
);
create index if not exists syncore_payroll_items_business_idx on public.syncore_payroll_items(business_id,period_id);

create table if not exists public.syncore_tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('todo','in_progress','done','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  assigned_to uuid references public.profiles(id) on delete set null,
  employee_id uuid references public.employees(id) on delete set null,
  due_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists syncore_tasks_business_status_idx on public.syncore_tasks(business_id,status,due_at);

create table if not exists public.syncore_inventory_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  sku text,
  unit text not null default 'шт.',
  quantity numeric(14,3) not null default 0 check (quantity >= 0),
  min_quantity numeric(14,3) not null default 0 check (min_quantity >= 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists syncore_inventory_business_idx on public.syncore_inventory_items(business_id,name);

create table if not exists public.syncore_inventory_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id uuid not null references public.syncore_inventory_items(id) on delete cascade,
  kind text not null check (kind in ('receipt','consumption')),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(14,2) not null default 0 check (unit_cost >= 0),
  note text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists syncore_inventory_movements_item_idx on public.syncore_inventory_movements(item_id,created_at desc);

create table if not exists public.syncore_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  currency text not null default 'RUB' check (currency in ('RUB','EUR','USD','KZT','BYN')),
  week_starts_on smallint not null default 1 check (week_starts_on between 0 and 6),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
insert into public.syncore_settings(business_id)
select id from public.businesses
on conflict (business_id) do nothing;

create or replace function public.syncore_has_permission(p_business_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = auth.uid()
  ) or exists (
    select 1 from public.syncore_members m
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and (p_permission = any(m.permissions) or '*' = any(m.permissions))
  );
$$;

create or replace function public.syncore_is_owner(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists(select 1 from public.businesses b where b.id = p_business_id and b.owner_id = auth.uid());
$$;

create or replace function public.syncore_create_invite(
  p_business_id uuid,
  p_email text,
  p_role text,
  p_employee_id uuid default null,
  p_permissions text[] default null
)
returns table(invite_id uuid, invite_token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token uuid := gen_random_uuid();
  v_permissions text[];
  v_email text := lower(trim(coalesce(p_email,'')));
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null or not public.syncore_is_owner(p_business_id) then
    raise exception 'Only the business owner can create SYNCORE invitations' using errcode = '42501';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  if p_role not in ('manager','accountant','scheduler','specialist') then
    raise exception 'Unsupported SYNCORE role' using errcode = '22023';
  end if;
  if p_employee_id is not null and not exists (
    select 1 from public.employees e where e.id = p_employee_id and e.business_id = p_business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '22023';
  end if;

  v_permissions := case p_role
    when 'manager' then array['business.view','team.view','team.manage','schedule.view','schedule.manage','finance.view','finance.manage','payroll.view','payroll.manage','tasks.view','tasks.manage','inventory.view','inventory.manage','analytics.view','settings.manage']
    when 'accountant' then array['business.view','finance.view','finance.manage','payroll.view','payroll.manage','analytics.view']
    when 'scheduler' then array['business.view','team.view','schedule.view','schedule.manage','tasks.view']
    else array['business.view','team.view','schedule.view','tasks.view']
  end;
  if p_permissions is not null then
    v_permissions := p_permissions;
  end if;

  delete from public.syncore_invites
  where business_id = p_business_id and email = v_email and accepted_at is null;

  insert into public.syncore_invites(business_id,email,role,employee_id,permissions,token_hash,created_by,expires_at)
  values (p_business_id,v_email,p_role,p_employee_id,v_permissions,md5(v_token::text),auth.uid(),v_expires)
  returning id into v_id;

  return query select v_id, v_token::text, v_expires;
end;
$$;

create or replace function public.syncore_accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_inv public.syncore_invites%rowtype;
begin
  if auth.uid() is null or v_email = '' then
    raise exception 'Sign in with the invited email address' using errcode = '42501';
  end if;
  select * into v_inv
  from public.syncore_invites i
  where i.token_hash = md5(coalesce(p_token,''))
    and i.accepted_at is null
    and i.expires_at > now()
    and i.email = v_email
  for update;
  if not found then
    raise exception 'Invitation is invalid, expired, or belongs to another email' using errcode = '22023';
  end if;
  insert into public.syncore_members(business_id,user_id,employee_id,role,permissions,status,invited_at)
  values (v_inv.business_id,auth.uid(),v_inv.employee_id,v_inv.role,v_inv.permissions,'active',now())
  on conflict (business_id,user_id) do update
    set employee_id = excluded.employee_id,
        role = excluded.role,
        permissions = excluded.permissions,
        status = 'active',
        invited_at = now(),
        updated_at = now();
  update public.syncore_invites set accepted_at = now() where id = v_inv.id;
  return v_inv.business_id;
end;
$$;

create or replace function public.syncore_revoke_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.syncore_invites i
  using public.businesses b
  where i.id = p_invite_id
    and b.id = i.business_id
    and b.owner_id = auth.uid()
    and i.accepted_at is null;
  if not found then
    raise exception 'Invitation not found or access denied' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.syncore_apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows integer;
begin
  if not exists (
    select 1 from public.syncore_inventory_items i
    where i.id = new.item_id and i.business_id = new.business_id
  ) then
    raise exception 'Inventory item does not belong to this business' using errcode = '23514';
  end if;
  if new.kind = 'receipt' then
    update public.syncore_inventory_items
      set quantity = quantity + new.quantity,
          updated_at = now()
      where id = new.item_id and business_id = new.business_id;
  else
    update public.syncore_inventory_items
      set quantity = quantity - new.quantity,
          updated_at = now()
      where id = new.item_id and business_id = new.business_id and quantity >= new.quantity;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'Insufficient inventory balance' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_inventory_movement_apply on public.syncore_inventory_movements;
create trigger syncore_inventory_movement_apply
after insert on public.syncore_inventory_movements
for each row execute function public.syncore_apply_inventory_movement();

create or replace function public.syncore_validate_member()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if new.employee_id is not null and not exists (
    select 1 from public.employees e where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  return new;
end;
$syncore$;
drop trigger if exists syncore_member_validate on public.syncore_members;
create trigger syncore_member_validate
before insert or update on public.syncore_members
for each row execute function public.syncore_validate_member();

create or replace function public.syncore_validate_finance_entry()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if new.employee_id is not null and not exists (
    select 1 from public.employees e where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  if new.booking_id is not null and not exists (
    select 1 from public.bookings b where b.id = new.booking_id and b.business_id = new.business_id
  ) then
    raise exception 'Booking does not belong to this business' using errcode = '23514';
  end if;
  return new;
end;
$syncore$;
drop trigger if exists syncore_finance_entry_validate on public.syncore_finance_entries;
create trigger syncore_finance_entry_validate
before insert or update on public.syncore_finance_entries
for each row execute function public.syncore_validate_finance_entry();

create or replace function public.syncore_validate_task()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if new.employee_id is not null and not exists (
    select 1 from public.employees e where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  if new.assigned_to is not null
     and not exists (select 1 from public.businesses b where b.id = new.business_id and b.owner_id = new.assigned_to)
     and not exists (select 1 from public.syncore_members m where m.business_id = new.business_id and m.user_id = new.assigned_to and m.status = 'active') then
    raise exception 'Assigned user is not an active member of this business' using errcode = '23514';
  end if;
  return new;
end;
$syncore$;
drop trigger if exists syncore_task_validate on public.syncore_tasks;
create trigger syncore_task_validate
before insert or update on public.syncore_tasks
for each row execute function public.syncore_validate_task();

create or replace function public.syncore_update_business_hours(
  p_business_id uuid,
  p_open_time text,
  p_close_time text,
  p_days integer[],
  p_break_start text default null,
  p_break_end text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if auth.uid() is null or not public.syncore_has_permission(p_business_id,'schedule.manage') then
    raise exception 'Schedule permission required' using errcode = '42501';
  end if;
  if p_open_time !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
revoke all on function public.syncore_update_business_hours(uuid,text,text,integer[],text,text) from public, anon;
revoke all on function public.syncore_update_employee_hours(uuid,uuid,text,text) from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;
grant execute on function public.syncore_update_business_hours(uuid,text,text,integer[],text,text) to authenticated;
grant execute on function public.syncore_update_employee_hours(uuid,uuid,text,text) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;

     or p_close_time !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;

     or p_close_time <= p_open_time then
    raise exception 'Invalid business opening hours' using errcode = '22023';
  end if;
  if coalesce(array_length(p_days,1),0) = 0 or exists(select 1 from unnest(p_days) d where d < 0 or d > 6) then
    raise exception 'Select at least one valid working day' using errcode = '22023';
  end if;
  if (p_break_start is null) <> (p_break_end is null) then
    raise exception 'Both break times must be provided together' using errcode = '22023';
  end if;
  if p_break_start is not null and (
    p_break_start !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;

    or p_break_end !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;

    or p_break_start <= p_open_time or p_break_end >= p_close_time or p_break_end <= p_break_start
  ) then
    raise exception 'Break must be inside business opening hours' using errcode = '22023';
  end if;
  select timezone into v_timezone from public.businesses where id=p_business_id;
  if v_timezone is null then raise exception 'Business not found' using errcode = 'P0002'; end if;
  if exists (
    select 1
    from public.bookings b
    cross join lateral (select b.starts_at at time zone v_timezone as local_start, b.ends_at at time zone v_timezone as local_end) t
    where b.business_id=p_business_id
      and b.status in ('pending','confirmed')
      and b.starts_at > now()
      and (
        not (extract(dow from t.local_start)::integer = any(p_days))
        or t.local_start::time < p_open_time::time
        or t.local_end::time > p_close_time::time
        or (p_break_start is not null and t.local_start::time < p_break_end::time and t.local_end::time > p_break_start::time)
      )
  ) then
    raise exception 'Schedule conflicts with future bookings. Move or resolve those bookings first.' using errcode = '23514';
  end if;
  update public.businesses
  set open_time=p_open_time, close_time=p_close_time, days=p_days,
      break_start=p_break_start, break_end=p_break_end
  where id=p_business_id;
  if not found then raise exception 'Business not found' using errcode = 'P0002'; end if;
end;
$syncore$;

create or replace function public.syncore_update_employee_hours(
  p_business_id uuid,
  p_employee_id uuid,
  p_open_time text,
  p_close_time text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if auth.uid() is null or not public.syncore_has_permission(p_business_id,'schedule.manage') then
    raise exception 'Schedule permission required' using errcode = '42501';
  end if;
  if p_open_time is not null and p_open_time !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;
 then
    raise exception 'Invalid employee opening time' using errcode = '22023';
  end if;
  if p_close_time is not null and p_close_time !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;
 then
    raise exception 'Invalid employee closing time' using errcode = '22023';
  end if;
  if (p_open_time is null) <> (p_close_time is null) then
    raise exception 'Both employee times must be provided together, or both left empty' using errcode = '22023';
  end if;
  if p_open_time is not null and p_close_time is not null and p_close_time <= p_open_time then
    raise exception 'Employee closing time must be after opening time' using errcode = '22023';
  end if;
  select timezone,open_time,close_time,break_start,break_end
    into v_timezone,v_business_open,v_business_close,v_break_start,v_break_end
    from public.businesses where id=p_business_id;
  if v_timezone is null then raise exception 'Business not found' using errcode = 'P0002'; end if;
  v_effective_open := coalesce(p_open_time,v_business_open);
  v_effective_close := coalesce(p_close_time,v_business_close);
  if v_effective_open < v_business_open or v_effective_close > v_business_close then
    raise exception 'Employee hours must remain inside business opening hours' using errcode = '23514';
  end if;
  if exists (
    select 1
    from public.bookings b
    cross join lateral (select b.starts_at at time zone v_timezone as local_start, b.ends_at at time zone v_timezone as local_end) t
    where b.business_id=p_business_id and b.employee_id=p_employee_id
      and b.status in ('pending','confirmed') and b.starts_at > now()
      and (
        t.local_start::time < v_effective_open::time
        or t.local_end::time > v_effective_close::time
        or (v_break_start is not null and t.local_start::time < v_break_end::time and t.local_end::time > v_break_start::time)
      )
  ) then
    raise exception 'Employee schedule conflicts with future bookings. Resolve those bookings first.' using errcode = '23514';
  end if;
  update public.employees
  set open_time=p_open_time, close_time=p_close_time
  where id=p_employee_id and business_id=p_business_id;
  if not found then raise exception 'Employee not found in this business' using errcode = 'P0002'; end if;
end;
$syncore$;

create or replace function public.syncore_validate_payroll_item()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.syncore_payroll_periods p
    where p.id = new.period_id and p.business_id = new.business_id
  ) then
    raise exception 'Payroll period does not belong to this business' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.employees e
    where e.id = new.employee_id and e.business_id = new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode = '23514';
  end if;
  new.calculated_amount := new.base_amount + new.commission_amount + new.bonus_amount - new.deduction_amount;
  if new.calculated_amount < 0 then
    raise exception 'Payroll total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists syncore_payroll_item_validate on public.syncore_payroll_items;
create trigger syncore_payroll_item_validate
before insert or update on public.syncore_payroll_items
for each row execute function public.syncore_validate_payroll_item();

alter table public.syncore_members enable row level security;
alter table public.syncore_invites enable row level security;
alter table public.syncore_finance_entries enable row level security;
alter table public.syncore_debts enable row level security;
alter table public.syncore_payroll_periods enable row level security;
alter table public.syncore_payroll_items enable row level security;
alter table public.syncore_tasks enable row level security;
alter table public.syncore_inventory_items enable row level security;
alter table public.syncore_inventory_movements enable row level security;
alter table public.syncore_settings enable row level security;

grant select, insert, update, delete on public.syncore_members to authenticated;
grant select, insert, update, delete on public.syncore_invites to authenticated;
grant select, insert, update, delete on public.syncore_finance_entries to authenticated;
grant select, insert, update, delete on public.syncore_debts to authenticated;
grant select, insert, update, delete on public.syncore_payroll_periods to authenticated;
grant select, insert, update, delete on public.syncore_payroll_items to authenticated;
grant select, insert, update, delete on public.syncore_tasks to authenticated;
grant select, insert, update, delete on public.syncore_inventory_items to authenticated;
grant select, insert, update, delete on public.syncore_inventory_movements to authenticated;
grant select, insert, update, delete on public.syncore_settings to authenticated;

drop policy if exists syncore_members_read on public.syncore_members;
create policy syncore_members_read on public.syncore_members for select to authenticated
using (user_id = auth.uid() or public.syncore_is_owner(business_id) or public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_members_owner_update on public.syncore_members;
create policy syncore_members_owner_update on public.syncore_members for update to authenticated
using (public.syncore_is_owner(business_id)) with check (public.syncore_is_owner(business_id));
drop policy if exists syncore_members_owner_delete on public.syncore_members;
create policy syncore_members_owner_delete on public.syncore_members for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_invites_owner_read on public.syncore_invites;
create policy syncore_invites_owner_read on public.syncore_invites for select to authenticated
using (public.syncore_is_owner(business_id));
drop policy if exists syncore_invites_owner_delete on public.syncore_invites;
create policy syncore_invites_owner_delete on public.syncore_invites for delete to authenticated
using (public.syncore_is_owner(business_id));

drop policy if exists syncore_finance_read on public.syncore_finance_entries;
create policy syncore_finance_read on public.syncore_finance_entries for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_finance_insert on public.syncore_finance_entries;
create policy syncore_finance_insert on public.syncore_finance_entries for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_finance_update on public.syncore_finance_entries;
create policy syncore_finance_update on public.syncore_finance_entries for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_finance_delete on public.syncore_finance_entries;
create policy syncore_finance_delete on public.syncore_finance_entries for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_debts_read on public.syncore_debts;
create policy syncore_debts_read on public.syncore_debts for select to authenticated
using (public.syncore_has_permission(business_id,'finance.view'));
drop policy if exists syncore_debts_insert on public.syncore_debts;
create policy syncore_debts_insert on public.syncore_debts for insert to authenticated
with check (public.syncore_has_permission(business_id,'finance.manage') and created_by = auth.uid());
drop policy if exists syncore_debts_update on public.syncore_debts;
create policy syncore_debts_update on public.syncore_debts for update to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'))
with check (public.syncore_has_permission(business_id,'finance.manage'));
drop policy if exists syncore_debts_delete on public.syncore_debts;
create policy syncore_debts_delete on public.syncore_debts for delete to authenticated
using (public.syncore_has_permission(business_id,'finance.manage'));

drop policy if exists syncore_payroll_periods_read on public.syncore_payroll_periods;
create policy syncore_payroll_periods_read on public.syncore_payroll_periods for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_periods_insert on public.syncore_payroll_periods;
create policy syncore_payroll_periods_insert on public.syncore_payroll_periods for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage') and created_by = auth.uid());
drop policy if exists syncore_payroll_periods_update on public.syncore_payroll_periods;
create policy syncore_payroll_periods_update on public.syncore_payroll_periods for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_periods_delete on public.syncore_payroll_periods;
create policy syncore_payroll_periods_delete on public.syncore_payroll_periods for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_payroll_items_read on public.syncore_payroll_items;
create policy syncore_payroll_items_read on public.syncore_payroll_items for select to authenticated
using (public.syncore_has_permission(business_id,'payroll.view'));
drop policy if exists syncore_payroll_items_insert on public.syncore_payroll_items;
create policy syncore_payroll_items_insert on public.syncore_payroll_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_update on public.syncore_payroll_items;
create policy syncore_payroll_items_update on public.syncore_payroll_items for update to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'))
with check (public.syncore_has_permission(business_id,'payroll.manage'));
drop policy if exists syncore_payroll_items_delete on public.syncore_payroll_items;
create policy syncore_payroll_items_delete on public.syncore_payroll_items for delete to authenticated
using (public.syncore_has_permission(business_id,'payroll.manage'));

drop policy if exists syncore_tasks_read on public.syncore_tasks;
create policy syncore_tasks_read on public.syncore_tasks for select to authenticated
using (public.syncore_has_permission(business_id,'tasks.view'));
drop policy if exists syncore_tasks_insert on public.syncore_tasks;
create policy syncore_tasks_insert on public.syncore_tasks for insert to authenticated
with check (public.syncore_has_permission(business_id,'tasks.manage') and created_by = auth.uid());
drop policy if exists syncore_tasks_update on public.syncore_tasks;
create policy syncore_tasks_update on public.syncore_tasks for update to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'))
with check (public.syncore_has_permission(business_id,'tasks.manage'));
drop policy if exists syncore_tasks_delete on public.syncore_tasks;
create policy syncore_tasks_delete on public.syncore_tasks for delete to authenticated
using (public.syncore_has_permission(business_id,'tasks.manage'));

drop policy if exists syncore_inventory_items_read on public.syncore_inventory_items;
create policy syncore_inventory_items_read on public.syncore_inventory_items for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_items_insert on public.syncore_inventory_items;
create policy syncore_inventory_items_insert on public.syncore_inventory_items for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_inventory_items_update on public.syncore_inventory_items;
create policy syncore_inventory_items_update on public.syncore_inventory_items for update to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'))
with check (public.syncore_has_permission(business_id,'inventory.manage'));
drop policy if exists syncore_inventory_items_delete on public.syncore_inventory_items;
create policy syncore_inventory_items_delete on public.syncore_inventory_items for delete to authenticated
using (public.syncore_has_permission(business_id,'inventory.manage'));

drop policy if exists syncore_inventory_movements_read on public.syncore_inventory_movements;
create policy syncore_inventory_movements_read on public.syncore_inventory_movements for select to authenticated
using (public.syncore_has_permission(business_id,'inventory.view'));
drop policy if exists syncore_inventory_movements_insert on public.syncore_inventory_movements;
create policy syncore_inventory_movements_insert on public.syncore_inventory_movements for insert to authenticated
with check (public.syncore_has_permission(business_id,'inventory.manage') and created_by = auth.uid());
drop policy if exists syncore_settings_read on public.syncore_settings;
create policy syncore_settings_read on public.syncore_settings for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));
drop policy if exists syncore_settings_insert on public.syncore_settings;
create policy syncore_settings_insert on public.syncore_settings for insert to authenticated
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());
drop policy if exists syncore_settings_update on public.syncore_settings;
create policy syncore_settings_update on public.syncore_settings for update to authenticated
using (public.syncore_has_permission(business_id,'settings.manage'))
with check (public.syncore_has_permission(business_id,'settings.manage') and updated_by = auth.uid());

-- Let explicitly invited SYNCORE users access only the relevant legacy rows.
drop policy if exists syncore_business_read on public.businesses;
create policy syncore_business_read on public.businesses for select to authenticated
using (public.syncore_has_permission(id,'business.view'));

drop policy if exists syncore_services_read on public.services;
create policy syncore_services_read on public.services for select to authenticated
using (public.syncore_has_permission(business_id,'business.view'));

drop policy if exists syncore_employees_read on public.employees;
create policy syncore_employees_read on public.employees for select to authenticated
using (public.syncore_has_permission(business_id,'team.view'));
drop policy if exists syncore_employees_insert on public.employees;
create policy syncore_employees_insert on public.employees for insert to authenticated
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_update on public.employees;
create policy syncore_employees_update on public.employees for update to authenticated
using (public.syncore_has_permission(business_id,'team.manage'))
with check (public.syncore_has_permission(business_id,'team.manage'));
drop policy if exists syncore_employees_delete on public.employees;
create policy syncore_employees_delete on public.employees for delete to authenticated
using (public.syncore_has_permission(business_id,'team.manage'));

drop policy if exists syncore_employee_services_read on public.employee_services;
create policy syncore_employee_services_read on public.employee_services for select to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.view')));
drop policy if exists syncore_employee_services_insert on public.employee_services;
create policy syncore_employee_services_insert on public.employee_services for insert to authenticated
with check (exists(select 1 from public.employees e join public.services s on s.id = employee_services.service_id and s.business_id = e.business_id where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));
drop policy if exists syncore_employee_services_delete on public.employee_services;
create policy syncore_employee_services_delete on public.employee_services for delete to authenticated
using (exists(select 1 from public.employees e where e.id = employee_services.employee_id and public.syncore_has_permission(e.business_id,'team.manage')));

drop policy if exists syncore_bookings_read on public.bookings;
create policy syncore_bookings_read on public.bookings for select to authenticated
using (public.syncore_has_permission(business_id,'schedule.view'));

revoke all on function public.syncore_has_permission(uuid,text) from public, anon;
revoke all on function public.syncore_is_owner(uuid) from public, anon;
revoke all on function public.syncore_apply_inventory_movement() from public, anon;
revoke all on function public.syncore_validate_member() from public, anon;
revoke all on function public.syncore_validate_finance_entry() from public, anon;
revoke all on function public.syncore_validate_task() from public, anon;
revoke all on function public.syncore_validate_payroll_item() from public, anon;
grant execute on function public.syncore_has_permission(uuid,text) to authenticated;
grant execute on function public.syncore_is_owner(uuid) to authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;
grant execute on function public.syncore_accept_invite(text) to authenticated;
grant execute on function public.syncore_revoke_invite(uuid) to authenticated;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public, anon;
revoke all on function public.syncore_accept_invite(text) from public, anon;
revoke all on function public.syncore_revoke_invite(uuid) from public, anon;
