-- SYNQR beta schema extensions that were previously applied manually.
-- This migration runs after schema.sql has created the core business tables and
-- before the security/RPC migrations that depend on these objects.

alter table public.profiles
  add column if not exists email text,
  add column if not exists city text,
  add column if not exists avatar text,
  add column if not exists ref_code text default substr(md5(random()::text || clock_timestamp()::text),1,8);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('CLIENT','BUSINESS','ADMIN','OWNER'));

create unique index if not exists profiles_ref_code_key on public.profiles(ref_code);
alter table public.profiles
  alter column ref_code set default substr(md5(gen_random_uuid()::text),1,12);
update public.profiles
set ref_code = substr(md5(id::text || gen_random_uuid()::text),1,12)
where ref_code is null;
alter table public.profiles alter column ref_code set not null;

-- Keep the denormalized email column in sync for admin user lists.
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  insert into public.profiles(id,full_name,email,role)
  values (
    new.id,
    new.raw_user_meta_data->>'name',
    new.email,
    case when new.raw_user_meta_data->>'role' = 'BUSINESS' then 'BUSINESS' else 'CLIENT' end
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

alter table public.businesses
  add column if not exists city text,
  add column if not exists owner_name text,
  add column if not exists open_time text default '09:00',
  add column if not exists close_time text default '18:00',
  add column if not exists days integer[] default array[1,2,3,4,5,6],
  add column if not exists break_start text,
  add column if not exists break_end text,
  add column if not exists boost_until timestamptz,
  add column if not exists promo_until timestamptz,
  add column if not exists design_until timestamptz,
  add column if not exists extra_promos integer not null default 0,
  add column if not exists verified boolean not null default false,
  add column if not exists banner_url text;

alter table public.services
  add column if not exists description text,
  add column if not exists image_url text;

alter table public.employees
  add column if not exists photo text,
  add column if not exists open_time text,
  add column if not exists close_time text;

alter table public.bookings
  add column if not exists svc_name text,
  add column if not exists price_rub integer,
  add column if not exists duration_min integer,
  add column if not exists emp_name text,
  add column if not exists client_name text,
  add column if not exists client_phone text;

alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('pending','confirmed','rejected','cancelled','done','noshow'));

alter table public.reviews add column if not exists client_name text;
alter table public.subscriptions
  add column if not exists plan_start date default current_date,
  add column if not exists plan_log jsonb not null default '[]'::jsonb;

update public.subscriptions set plan_start = current_date where plan_start is null;
update public.subscriptions set plan_log = '[]'::jsonb where plan_log is null;
alter table public.subscriptions
  alter column plan_start set default current_date,
  alter column plan_start set not null,
  alter column plan_log set default '[]'::jsonb,
  alter column plan_log set not null;

update public.businesses set days = array[1,2,3,4,5,6] where days is null;
alter table public.businesses alter column days set not null;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text,
  type text not null check (type in ('question','idea','complaint','bug')),
  topic text not null,
  message text not null,
  status text not null default 'new' check (status in ('new','progress','answered','closed')),
  reply text,
  created_at timestamptz default now()
);

create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  created_at timestamptz default now(),
  actor uuid
);

create table if not exists public.subscription_plans (
  plan text primary key check (plan in ('FREE','START','PRO','BUSINESS')),
  price_rub integer not null default 0,
  max_services integer not null,
  max_employees integer not null,
  max_promos integer not null,
  features text not null default '',
  active boolean not null default true
);

create table if not exists public.page_views (
  id bigserial primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  source text not null check (source in ('link','qr')),
  created_at timestamptz default now()
);
create index if not exists page_views_biz on public.page_views(business_id);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  title text not null,
  description text,
  image_url text,
  kind text not null default 'percent' check (kind in ('percent','fixed','special')),
  value integer,
  starts_on date not null default current_date,
  ends_on date not null,
  status text not null default 'active' check (status in ('active','paused','disabled')),
  created_at timestamptz default now(),
  check (ends_on >= starts_on)
);
create index if not exists promotions_biz on public.promotions(business_id);

create table if not exists public.synqre_rules (
  key text primary key,
  kind text not null check (kind in ('earn','spend')),
  title text not null,
  amount integer not null check (amount >= 0),
  active boolean not null default true,
  role text not null default 'ALL' check (role in ('ALL','CLIENT','BUSINESS'))
);

create table if not exists public.synqre_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason text not null,
  ref text,
  kind text not null default 'earn' check (kind in ('earn','spend','adjust')),
  created_by uuid,
  created_at timestamptz default now()
);

create table if not exists public.synqre_perks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null,
  note text,
  used boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  inviter uuid not null references public.profiles(id) on delete cascade,
  invitee uuid not null unique references public.profiles(id) on delete cascade,
  rewarded boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text,
  reward_type text not null check (reward_type in ('synqre','plan','discount')),
  reward_value integer not null default 0,
  reward_plan text check (reward_plan in ('START','PRO','BUSINESS')),
  reward_days integer,
  audience text not null default 'ALL' check (audience in ('ALL','CLIENT','BUSINESS')),
  starts_at timestamptz default now(),
  ends_at timestamptz,
  max_uses integer,
  per_user integer not null default 1,
  status text not null default 'active' check (status in ('active','paused','finished')),
  created_at timestamptz default now(),
  check (reward_type <> 'plan' or (reward_plan is not null and reward_days > 0))
);

create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.promo_codes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid,
  created_at timestamptz default now()
);

create table if not exists public.admin_permissions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  perm text not null check (perm in (
    'moderate_business','verify','block_users','manage_promos','manage_codes',
    'manage_tariffs','manage_synqre','view_analytics','manage_content',
    'view_complaints','manage_businesses'
  )),
  primary key (user_id,perm)
);

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  until timestamptz,
  blocked_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  lifted_at timestamptz,
  lifted_by uuid
);
create index if not exists user_blocks_user on public.user_blocks(user_id);

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  link text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text,
  created_at timestamptz default now(),
  decided_by uuid,
  decided_at timestamptz
);

create table if not exists public.booking_events (
  id bigserial primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  status text not null,
  actor uuid,
  created_at timestamptz default now()
);

create index if not exists feedback_user_created_idx on public.feedback(user_id,created_at desc);
create index if not exists admin_logs_created_idx on public.admin_logs(created_at desc);
create index if not exists booking_events_booking_created_idx on public.booking_events(booking_id,created_at);
create index if not exists promo_redemptions_code_user_idx on public.promo_redemptions(code_id,user_id);
create index if not exists synqre_ledger_user_created_idx on public.synqre_ledger(user_id,created_at desc);
create index if not exists synqre_perks_user_idx on public.synqre_perks(user_id);
create index if not exists referrals_inviter_idx on public.referrals(inviter);
create index if not exists verification_requests_business_status_idx on public.verification_requests(business_id,status);

alter table public.feedback enable row level security;
alter table public.admin_logs enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.page_views enable row level security;
alter table public.promotions enable row level security;
alter table public.synqre_rules enable row level security;
alter table public.synqre_ledger enable row level security;
alter table public.synqre_perks enable row level security;
alter table public.referrals enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.user_blocks enable row level security;
alter table public.verification_requests enable row level security;
alter table public.booking_events enable row level security;

insert into public.subscription_plans(plan,price_rub,max_services,max_employees,max_promos,features,active)
values
  ('FREE',0,5,2,1,'',true),
  ('START',199,15,5,3,'',true),
  ('PRO',399,50,15,10,'',true),
  ('BUSINESS',799,999,999,50,'',true)
on conflict (plan) do nothing;

insert into public.synqre_rules(key,kind,title,amount,role,active)
values
  ('biz_first10','earn','Первые 10 завершённых записей',50,'BUSINESS',true),
  ('biz_profile','earn','Заполнение профиля бизнеса',50,'BUSINESS',true),
  ('booking_done','earn','Завершённая запись',5,'CLIENT',true),
  ('email_confirmed','earn','Подтверждение email',10,'ALL',true),
  ('referral_business','earn','Приглашённый предприниматель активировал бизнес',100,'ALL',true),
  ('referral_client','earn','Приглашённый клиент совершил первый визит',20,'ALL',true),
  ('review','earn','Отзыв после посещения',5,'CLIENT',true),
  ('boost7','spend','Поднятие бизнеса в каталоге на 7 дней',150,'BUSINESS',true),
  ('design','spend','Дополнительное оформление страницы (30 дней)',100,'BUSINESS',true),
  ('offer_slot','spend','Размещение специального предложения (+1 акция)',100,'BUSINESS',true),
  ('promote3','spend','Дополнительное продвижение на 3 дня',80,'BUSINESS',true),
  ('tariff_discount','spend','Скидка на тариф',200,'BUSINESS',true)
on conflict (key) do nothing;

insert into public.subscriptions(business_id,plan_log)
select b.id,jsonb_build_array(jsonb_build_object('d',current_date,'p','FREE','by','система'))
from public.businesses b
on conflict (business_id) do nothing;

-- Role helpers must exist before the following migrations create RLS policies/RPCs.
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public
as $function$ select role from public.profiles where id = auth.uid() $function$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public
as $function$ select coalesce(public.my_role() = 'OWNER', false) $function$;

create or replace function public.is_blocked(u uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public
as $function$
  select exists (
    select 1 from public.user_blocks
    where user_id = u and lifted_at is null and (until is null or until > now())
  )
$function$;

create or replace function public.is_member(bid uuid)
returns boolean language sql stable security definer set search_path = public
as $function$
  select exists(select 1 from public.businesses where id = bid and owner_id = auth.uid())
      or exists(select 1 from public.business_members where business_id = bid and user_id = auth.uid())
$function$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $function$
  select public.is_owner()
      or (public.my_role() = 'ADMIN' and not public.is_blocked())
$function$;

create or replace function public.has_perm(p text)
returns boolean language sql stable security definer set search_path = public
as $function$
  select public.is_owner()
      or (
        public.my_role() = 'ADMIN'
        and not public.is_blocked()
        and exists (
          select 1 from public.admin_permissions
          where user_id = auth.uid() and perm = p
        )
      )
$function$;

create or replace function public.create_subscription()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  insert into public.subscriptions(business_id,plan_log)
  values (new.id,jsonb_build_array(jsonb_build_object('d',current_date,'p','FREE','by','система')))
  on conflict do nothing;
  return new;
end;
$function$;

drop trigger if exists create_subscription_t on public.businesses;
create trigger create_subscription_t after insert on public.businesses
for each row execute function public.create_subscription();

create or replace function public.effective_plan(bid uuid)
returns text language sql stable security definer set search_path = public
as $function$
  select case when s.current_period_end is null or s.current_period_end > now()
    then s.plan else 'FREE' end
  from public.subscriptions s where s.business_id = bid
$function$;

create or replace function public.plan_limit(bid uuid, what text)
returns integer language sql stable security definer set search_path = public
as $function$
  select case what
    when 'services' then p.max_services
    when 'employees' then p.max_employees
    else p.max_promos
  end
  from public.subscription_plans p
  where p.plan = public.effective_plan(bid)
$function$;

create or replace function public.track_view(p_slug text,p_src text)
returns void language plpgsql security definer set search_path = public
as $function$
declare v_business uuid;
begin
  if length(coalesce(p_slug,'')) > 64 then return; end if;
  select id into v_business from public.businesses
  where slug = p_slug and status = 'approved';
  if v_business is not null then
    insert into public.page_views(business_id,source)
    values (v_business,case when p_src='qr' then 'qr' else 'link' end);
  end if;
end;
$function$;

create or replace function public.guard_promo()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.created_at := now();
      if new.status not in ('active','paused') then new.status := 'active'; end if;
    end if;
    if tg_op = 'UPDATE' and (
      new.id is distinct from old.id
      or new.created_at is distinct from old.created_at
      or (
      (old.status = 'disabled' or new.status = 'disabled')
      and new.status is distinct from old.status
      )
    ) then
      raise exception 'Недостаточно прав';
    end if;
    if tg_op = 'UPDATE' and new.business_id is distinct from old.business_id then
      raise exception 'Недостаточно прав';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_promo_t on public.promotions;
drop trigger if exists a_guard_promo_t on public.promotions;
create trigger a_guard_promo_t before insert or update on public.promotions
for each row execute function public.guard_promo();

create or replace function public.chk_verif()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  perform pg_advisory_xact_lock(hashtext(new.business_id::text));
  new.created_at := now();
  new.status := 'pending';
  new.reason := null;
  new.decided_by := null;
  new.decided_at := null;
  if new.link !~* '^https?://[^ ]+\.[^ ]+' then
    raise exception 'Укажите корректную ссылку (https://…)';
  end if;
  if exists (
    select 1 from public.verification_requests
    where business_id = new.business_id and status = 'pending'
  ) then
    raise exception 'Заявка уже на проверке';
  end if;
  if exists (
    select 1 from public.businesses
    where id = new.business_id and verified
  ) then
    raise exception 'Бизнес уже подтверждён';
  end if;
  return new;
end;
$function$;

drop trigger if exists chk_verif_t on public.verification_requests;
create trigger chk_verif_t before insert on public.verification_requests
for each row execute function public.chk_verif();

create or replace function public.trg_booking_events()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.booking_events(booking_id,status,actor)
    values (new.id,new.status,auth.uid());
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_booking_events_t on public.bookings;
create trigger trg_booking_events_t after insert or update of status on public.bookings
for each row execute function public.trg_booking_events();

create or replace function public.trg_business_rewards()
returns trigger language plpgsql security definer set search_path = public
as $function$
declare v_ref public.referrals;
begin
  if new.status = 'approved' then
    if coalesce(new.description,'') <> ''
       and coalesce(new.address,'') <> ''
       and coalesce(new.phone,'') <> ''
       and coalesce(new.city,'') <> ''
       and new.category_id is not null then
      perform public.synqre_grant(new.owner_id,'biz_profile','u');
    end if;

    if tg_op = 'INSERT' or old.status is distinct from 'approved' then
      select * into v_ref from public.referrals
      where invitee = new.owner_id and rewarded = false
      for update;
      if found and (select role from public.profiles where id = new.owner_id) = 'BUSINESS' then
        perform public.synqre_grant(v_ref.inviter,'referral_business',new.owner_id::text);
        update public.referrals set rewarded = true where id = v_ref.id;
      end if;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_business_rewards_t on public.businesses;
create trigger trg_business_rewards_t after insert or update on public.businesses
for each row execute function public.trg_business_rewards();

create or replace function public.trg_email_bonus()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  if new.email_confirmed_at is not null
     and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    perform public.synqre_grant(new.id,'email_confirmed','u');
  end if;
  return new;
end;
$function$;

drop trigger if exists zz_email_bonus on auth.users;
create trigger zz_email_bonus after insert or update of email_confirmed_at on auth.users
for each row execute function public.trg_email_bonus();

create or replace function public.trg_review_reward()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  if new.booking_id is not null and exists (
    select 1 from public.bookings
    where id = new.booking_id and client_id = new.client_id and status = 'done'
  ) then
    perform public.synqre_grant(new.client_id,'review',new.booking_id::text);
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_review_reward_t on public.reviews;
create trigger trg_review_reward_t after insert on public.reviews
for each row execute function public.trg_review_reward();

create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  cmd record;
  tbl name;
begin
  for cmd in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE','CREATE TABLE AS','SELECT INTO')
      and object_type in ('table','partitioned table')
  loop
    if cmd.schema_name = 'public' then
      begin
        select c.relname into tbl from pg_catalog.pg_class c where c.oid = cmd.objid;
        execute format('alter table if exists %I.%I enable row level security',cmd.schema_name,tbl);
      exception when others then
        raise log 'rls_auto_enable: could not enable RLS for %',cmd.object_identity;
      end;
    end if;
  end loop;
end;
$function$;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls
on ddl_command_end
when tag in ('CREATE TABLE','CREATE TABLE AS','SELECT INTO')
execute function public.rls_auto_enable();

revoke execute on function public.create_subscription() from public, anon, authenticated;
revoke execute on function public.effective_plan(uuid) from public, anon, authenticated;
revoke execute on function public.plan_limit(uuid,text) from public, anon, authenticated;
revoke execute on function public.guard_promo() from public, anon, authenticated;
revoke execute on function public.chk_verif() from public, anon, authenticated;
revoke execute on function public.trg_booking_events() from public, anon, authenticated;
revoke execute on function public.trg_business_rewards() from public, anon, authenticated;
revoke execute on function public.trg_email_bonus() from public, anon, authenticated;
revoke execute on function public.trg_review_reward() from public, anon, authenticated;
revoke execute on function public.track_view(text,text) from public;
grant execute on function public.track_view(text,text) to anon, authenticated;
revoke execute on function public.guard_promo() from public, anon, authenticated;
revoke execute on function public.chk_verif() from public, anon, authenticated;
revoke execute on function public.trg_booking_events() from public, anon, authenticated;
revoke execute on function public.trg_business_rewards() from public, anon, authenticated;
revoke execute on function public.trg_email_bonus() from public, anon, authenticated;
revoke execute on function public.trg_review_reward() from public, anon, authenticated;