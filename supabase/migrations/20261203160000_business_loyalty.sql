-- Business-specific loyalty: immutable points ledger and personal offers.
create table if not exists public.business_loyalty_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  enabled boolean not null default false,
  points_per_100_rub numeric(8,2) not null default 1 check (points_per_100_rub between 0.1 and 1000),
  created_by uuid not null references public.profiles(id),
  updated_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.business_loyalty_settings enable row level security;
grant select,insert,update on public.business_loyalty_settings to authenticated;
drop policy if exists business_loyalty_settings_read on public.business_loyalty_settings;
create policy business_loyalty_settings_read on public.business_loyalty_settings for select to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.view'));
drop policy if exists business_loyalty_settings_insert on public.business_loyalty_settings;
create policy business_loyalty_settings_insert on public.business_loyalty_settings for insert to authenticated
with check ((exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage')) and created_by=(select auth.uid()) and updated_by=(select auth.uid()));
drop policy if exists business_loyalty_settings_update on public.business_loyalty_settings;
create policy business_loyalty_settings_update on public.business_loyalty_settings for update to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage'))
with check ((exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage')) and updated_by=(select auth.uid()));

create table if not exists public.business_loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount_points integer not null check (amount_points <> 0 and abs(amount_points) <= 1000000),
  kind text not null check (kind in ('earn','redeem')),
  booking_id uuid references public.bookings(id) on delete set null,
  reason text not null check (length(trim(reason)) between 1 and 240),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check ((kind='earn' and amount_points>0) or (kind='redeem' and amount_points<0))
);
create index if not exists business_loyalty_transactions_business_client_idx
  on public.business_loyalty_transactions(business_id,client_id,created_at desc);
create unique index if not exists business_loyalty_booking_award_idx
  on public.business_loyalty_transactions(booking_id) where booking_id is not null and kind='earn';
alter table public.business_loyalty_transactions enable row level security;
grant select,insert on public.business_loyalty_transactions to authenticated;
drop policy if exists business_loyalty_transactions_client_read on public.business_loyalty_transactions;
create policy business_loyalty_transactions_client_read on public.business_loyalty_transactions for select to authenticated
using (client_id=(select auth.uid()));
drop policy if exists business_loyalty_transactions_business_read on public.business_loyalty_transactions;
create policy business_loyalty_transactions_business_read on public.business_loyalty_transactions for select to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.view'));
drop policy if exists business_loyalty_transactions_manage on public.business_loyalty_transactions;
create policy business_loyalty_transactions_manage on public.business_loyalty_transactions for insert to authenticated
with check ((exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage')) and created_by=(select auth.uid())
  and exists(select 1 from public.bookings bk where bk.business_id=business_loyalty_transactions.business_id and bk.client_id=business_loyalty_transactions.client_id)\n  and (business_loyalty_transactions.booking_id is null or exists(select 1 from public.bookings bk where bk.id=business_loyalty_transactions.booking_id and bk.business_id=business_loyalty_transactions.business_id and bk.client_id=business_loyalty_transactions.client_id and bk.status='done')));


create or replace function public.guard_business_loyalty_points()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $loyalty_guard$
declare
  current_balance bigint;
begin
  if new.kind='redeem' then
    perform pg_advisory_xact_lock(hashtextextended(new.business_id::text||':'||new.client_id::text,0));
    select coalesce(sum(amount_points),0) into current_balance
    from public.business_loyalty_transactions
    where business_id=new.business_id and client_id=new.client_id;
    if current_balance + new.amount_points < 0 then
      raise exception 'Недостаточно бонусных баллов для списания' using errcode='23514';
    end if;
  end if;
  return new;
end;
$loyalty_guard$;
drop trigger if exists business_loyalty_points_guard on public.business_loyalty_transactions;
create trigger business_loyalty_points_guard before insert on public.business_loyalty_transactions
for each row execute function public.guard_business_loyalty_points();
revoke execute on function public.guard_business_loyalty_points() from public,anon,authenticated;

create table if not exists public.business_personal_offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 100),
  description text check (description is null or length(description) <= 500),
  kind text not null check (kind in ('percent','fixed','special')),
  value integer,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'active' check (status in ('active','paused','redeemed')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on>=starts_on),
  check ((kind='percent' and value between 1 and 99) or (kind='fixed' and value>0) or (kind='special'))
);
create index if not exists business_personal_offers_client_idx
  on public.business_personal_offers(client_id,status,ends_on);
create index if not exists business_personal_offers_business_idx
  on public.business_personal_offers(business_id,status,created_at desc);
alter table public.business_personal_offers enable row level security;
grant select,insert,update on public.business_personal_offers to authenticated;
drop policy if exists business_personal_offers_client_read on public.business_personal_offers;
create policy business_personal_offers_client_read on public.business_personal_offers for select to authenticated
using (client_id=(select auth.uid()) and status='active' and starts_on<=current_date and ends_on>=current_date);
drop policy if exists business_personal_offers_business_read on public.business_personal_offers;
create policy business_personal_offers_business_read on public.business_personal_offers for select to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.view'));
drop policy if exists business_personal_offers_insert on public.business_personal_offers;
create policy business_personal_offers_insert on public.business_personal_offers for insert to authenticated
with check ((exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage')) and created_by=(select auth.uid())
  and exists(select 1 from public.bookings bk where bk.business_id=business_personal_offers.business_id and bk.client_id=business_personal_offers.client_id));
drop policy if exists business_personal_offers_update on public.business_personal_offers;
create policy business_personal_offers_update on public.business_personal_offers for update to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage'))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
  or public.syncore_has_permission(business_id,'loyalty.manage'));

create or replace function public.set_business_loyalty_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $loyalty$
begin
  if tg_table_name='business_personal_offers' and tg_op='UPDATE' then
    if new.business_id is distinct from old.business_id or new.client_id is distinct from old.client_id
       or new.code is distinct from old.code or new.created_by is distinct from old.created_by then
      raise exception 'Нельзя менять владельца, клиента или код персонального предложения';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$loyalty$;
drop trigger if exists business_loyalty_settings_updated_at on public.business_loyalty_settings;
create trigger business_loyalty_settings_updated_at before update on public.business_loyalty_settings
for each row execute function public.set_business_loyalty_updated_at();
drop trigger if exists business_personal_offers_updated_at on public.business_personal_offers;
create trigger business_personal_offers_updated_at before update on public.business_personal_offers
for each row execute function public.set_business_loyalty_updated_at();
revoke execute on function public.set_business_loyalty_updated_at() from public,anon,authenticated;
