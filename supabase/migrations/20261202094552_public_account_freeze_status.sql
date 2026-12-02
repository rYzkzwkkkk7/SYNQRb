create table if not exists public.account_public_status (
 user_id uuid primary key references auth.users(id) on delete cascade,
 is_frozen boolean not null default false,
 frozen_until timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.account_public_status enable row level security;
revoke all on public.account_public_status from public;
grant select on public.account_public_status to anon,authenticated;
create policy account_public_status_public_read on public.account_public_status for select to anon,authenticated using(true);
create or replace function public.sync_member_freeze_marker() returns trigger language plpgsql security definer set search_path='' as $$
declare active_now boolean;
begin
 active_now:=new.lifted_at is null and (new.until is null or new.until>now());
 update public.member_profiles set is_frozen=active_now,frozen_until=case when active_now then new.until else null end,updated_at=now() where user_id=new.user_id;
 insert into public.account_public_status(user_id,is_frozen,frozen_until,updated_at) values(new.user_id,active_now,case when active_now then new.until else null end,now())
 on conflict(user_id) do update set is_frozen=excluded.is_frozen,frozen_until=excluded.frozen_until,updated_at=excluded.updated_at;
 return new;
end; $$;
revoke all on function public.sync_member_freeze_marker() from public,anon,authenticated;
create or replace function public.admin_block_user(p_user uuid,p_reason text,p_days integer default null) returns void language plpgsql security definer set search_path='' as $$
declare target_role text; freeze_until timestamptz;
begin
 if not public.has_perm('block_users') then raise exception 'Недостаточно прав'; end if;
 if coalesce(trim(p_reason),'')='' then raise exception 'Укажите причину заморозки'; end if;
 if p_days is not null and (p_days<1 or p_days>3650) then raise exception 'Срок заморозки должен быть от 1 до 3650 дней'; end if;
 if p_user is null then raise exception 'Пользователь не найден'; end if;
 if p_user=auth.uid() then raise exception 'Нельзя заморозить себя'; end if;
 perform pg_advisory_xact_lock(hashtext(p_user::text));
 select p.role into target_role from public.profiles p where p.id=p_user;
 if target_role is null then raise exception 'Пользователь не найден'; end if;
 if target_role='OWNER' then raise exception 'Нельзя заморозить владельца'; end if;
 if target_role='ADMIN' and not public.is_owner() then raise exception 'Администраторов замораживает только владелец'; end if;
 freeze_until:=case when p_days is null then null else now()+make_interval(days=>p_days) end;
 update public.user_blocks set lifted_at=now(),lifted_by=auth.uid() where user_id=p_user and lifted_at is null;
 insert into public.user_blocks(user_id,reason,until,blocked_by) values(p_user,trim(p_reason),freeze_until,auth.uid());
 update public.member_profiles set is_frozen=true,frozen_until=freeze_until,updated_at=now() where user_id=p_user;
 insert into public.account_public_status(user_id,is_frozen,frozen_until,updated_at) values(p_user,true,freeze_until,now())
 on conflict(user_id) do update set is_frozen=true,frozen_until=excluded.frozen_until,updated_at=now();
 perform public.log_admin('Заморозка аккаунта '||p_user::text||': '||trim(p_reason)||coalesce(' ('||p_days||' дн.)',' (бессрочно)'));
 insert into public.notifications(user_id,title) values(p_user,'Ваш аккаунт заморожен: '||trim(p_reason));
end; $$;
create or replace function public.admin_unblock_user(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare target_role text;
begin
 if not public.has_perm('block_users') then raise exception 'Недостаточно прав'; end if;
 if p_user is null then raise exception 'Пользователь не найден'; end if;
 perform pg_advisory_xact_lock(hashtext(p_user::text));
 select p.role into target_role from public.profiles p where p.id=p_user;
 if target_role is null then raise exception 'Пользователь не найден'; end if;
 if target_role='OWNER' then raise exception 'Нельзя разморозить владельца через панель администратора'; end if;
 if target_role='ADMIN' and not public.is_owner() then raise exception 'Администраторов размораживает только владелец'; end if;
 update public.user_blocks set lifted_at=now(),lifted_by=auth.uid() where user_id=p_user and lifted_at is null;
 if not found then raise exception 'Активная заморозка не найдена'; end if;
 update public.member_profiles set is_frozen=false,frozen_until=null,updated_at=now() where user_id=p_user;
 insert into public.account_public_status(user_id,is_frozen,frozen_until,updated_at) values(p_user,false,null,now())
 on conflict(user_id) do update set is_frozen=false,frozen_until=null,updated_at=now();
 perform public.log_admin('Разморозка аккаунта '||p_user::text);
 insert into public.notifications(user_id,title) values(p_user,'Ваш аккаунт разморожен');
end; $$;
insert into public.account_public_status(user_id,is_frozen,frozen_until,updated_at)
select p.id,exists(select 1 from public.user_blocks b where b.user_id=p.id and b.lifted_at is null and (b.until is null or b.until>now())),
 (select b.until from public.user_blocks b where b.user_id=p.id and b.lifted_at is null and (b.until is null or b.until>now()) order by b.created_at desc limit 1),now()
from public.profiles p
on conflict(user_id) do update set is_frozen=excluded.is_frozen,frozen_until=excluded.frozen_until,updated_at=excluded.updated_at;