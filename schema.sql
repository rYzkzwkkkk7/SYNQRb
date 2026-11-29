-- SYNQR 1.0: схема Supabase. Вставьте целиком в SQL Editor и нажмите Run.
create extension if not exists btree_gist;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, phone text, telegram_id bigint unique,
  role text not null default 'CLIENT' check (role in ('CLIENT','BUSINESS','ADMIN')),
  created_at timestamptz default now()
);
create table business_categories (id serial primary key, name text unique not null);
insert into business_categories(name) values ('Салоны красоты'),('Автосервисы'),('Образование'),('Спорт'),('Частные специалисты'),('Ремонт');

create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id),
  category_id int references business_categories(id),
  name text not null, slug text unique not null default substr(md5(random()::text),1,8),
  description text, address text, phone text, image_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','blocked')),
  created_at timestamptz default now()
);
create table business_members (business_id uuid references businesses on delete cascade, user_id uuid references profiles on delete cascade, role text default 'staff', primary key (business_id,user_id));
create table services (id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses on delete cascade, name text not null, price_rub int not null check (price_rub>=0), duration_min int not null check (duration_min>0), is_active boolean default true);
create table employees (id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses on delete cascade, name text not null, is_active boolean default true);
create table employee_services (employee_id uuid references employees on delete cascade, service_id uuid references services on delete cascade, primary key (employee_id,service_id));
create table working_hours (id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses on delete cascade, employee_id uuid references employees on delete cascade, weekday smallint not null check (weekday between 0 and 6), opens time not null, closes time not null check (closes>opens));
create table bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses, service_id uuid not null references services,
  employee_id uuid references employees, client_id uuid not null references profiles,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at>starts_at),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled','done')),
  created_at timestamptz default now(),
  -- запрет пересечения активных записей одного специалиста (или бизнеса, если специалист не выбран)
  exclude using gist ((coalesce(employee_id,business_id)) with =, tstzrange(starts_at,ends_at) with &&) where (status in ('pending','confirmed'))
);
create table reviews (id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses on delete cascade, client_id uuid not null references profiles, booking_id uuid unique references bookings, rating smallint not null check (rating between 1 and 5), comment text, created_at timestamptz default now());
create table favorites (user_id uuid references profiles on delete cascade, business_id uuid references businesses on delete cascade, primary key (user_id,business_id));
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, title text not null, body text, is_read boolean default false, created_at timestamptz default now());
create table subscriptions (business_id uuid primary key references businesses on delete cascade, plan text not null default 'FREE' check (plan in ('FREE','START','PRO','BUSINESS')), price_rub int not null default 0, status text not null default 'active', current_period_end timestamptz);

create index on businesses(status); create index on businesses(owner_id); create index on services(business_id);
create index on bookings(business_id,starts_at); create index on bookings(client_id); create index on notifications(user_id,is_read);

-- Вспомогательные функции (security definer, чтобы политики не зацикливались)
create function my_role() returns text language sql security definer stable set search_path=public as $$ select role from profiles where id=auth.uid() $$;
create function is_admin() returns boolean language sql security definer stable set search_path=public as $$ select coalesce(my_role()='ADMIN',false) $$;
create function is_member(bid uuid) returns boolean language sql security definer stable set search_path=public as $$
  select exists(select 1 from businesses where id=bid and owner_id=auth.uid()) or exists(select 1 from business_members where business_id=bid and user_id=auth.uid()) $$;

-- Профиль при регистрации: роль ADMIN выдать через публичную регистрацию нельзя
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id,full_name,role) values (new.id, new.raw_user_meta_data->>'name', case when new.raw_user_meta_data->>'role'='BUSINESS' then 'BUSINESS' else 'CLIENT' end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Только админ меняет статус бизнеса; новый бизнес всегда на модерации
create function guard_business() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then
    if tg_op='INSERT' then new.status:='pending'; new.owner_id:=auth.uid();
    elsif new.status<>old.status or new.owner_id<>old.owner_id then raise exception 'Недостаточно прав'; end if;
  end if;
  return new;
end $$;
create trigger guard_business_t before insert or update on businesses for each row execute function guard_business();
create function guard_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.role<>old.role and not is_admin() then raise exception 'Недостаточно прав'; end if; return new; end $$;
create trigger guard_profile_t before update on profiles for each row execute function guard_profile();

-- Row Level Security
do $$ declare t text; begin
  foreach t in array array['profiles','business_categories','businesses','business_members','services','employees','employee_services','working_hours','bookings','reviews','favorites','notifications','subscriptions'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
  end loop; end $$;

create policy p_sel on profiles for select using (id=auth.uid());
create policy p_upd on profiles for update using (id=auth.uid()) with check (id=auth.uid());
create policy c_sel on business_categories for select using (true);
create policy b_sel on businesses for select using (status='approved' or owner_id=auth.uid() or is_member(id));
create policy b_ins on businesses for insert with check (owner_id=auth.uid() and my_role()='BUSINESS');
create policy b_upd on businesses for update using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy m_sel on business_members for select using (user_id=auth.uid() or is_member(business_id));
create policy sv_sel on services for select using (exists(select 1 from businesses b where b.id=business_id and b.status='approved') or is_member(business_id));
create policy sv_all on services for all using (is_member(business_id)) with check (is_member(business_id));
create policy em_sel on employees for select using (exists(select 1 from businesses b where b.id=business_id and b.status='approved') or is_member(business_id));
create policy em_all on employees for all using (is_member(business_id)) with check (is_member(business_id));
create policy es_sel on employee_services for select using (true);
create policy es_all on employee_services for all using (exists(select 1 from employees e where e.id=employee_id and is_member(e.business_id))) with check (exists(select 1 from employees e where e.id=employee_id and is_member(e.business_id)));
create policy wh_sel on working_hours for select using (exists(select 1 from businesses b where b.id=business_id and b.status='approved') or is_member(business_id));
create policy wh_all on working_hours for all using (is_member(business_id)) with check (is_member(business_id));
create policy bk_sel on bookings for select using (client_id=auth.uid() or is_member(business_id));
create policy bk_ins on bookings for insert with check (client_id=auth.uid() and status='pending');
create policy bk_biz on bookings for update using (is_member(business_id)) with check (is_member(business_id));
create policy bk_cli on bookings for update using (client_id=auth.uid()) with check (client_id=auth.uid() and status='cancelled');
create policy rv_sel on reviews for select using (true);
create policy rv_ins on reviews for insert with check (client_id=auth.uid());
create policy fv_all on favorites for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy nt_all on notifications for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy sb_sel on subscriptions for select using (is_member(business_id));

-- Как назначить администратора (вручную, подставьте свой email):
-- update profiles set role='ADMIN' where id=(select id from auth.users where email='you@example.com');
-- update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"ADMIN"}' where email='you@example.com';
