alter table public.member_profiles add column if not exists is_frozen boolean not null default false, add column if not exists frozen_until timestamptz;
create or replace function public.admin_block_user(p_user uuid,p_reason text,p_days integer default null) returns void language plpgsql security definer set search_path='' as $$
declare target_role text; freeze_until timestamptz;
begin
 if not public.has_perm('block_users') then raise exception 'Недостаточно прав'; end if;
 if coalesce(trim(p_reason),'')='' then raise exception 'Укажите причину заморозки'; end if;
 if p_days is not null and p_days<1 then raise exception 'Срок заморозки должен быть не меньше одного дня'; end if;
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
 perform public.log_admin('Разморозка аккаунта '||p_user::text);
 insert into public.notifications(user_id,title) values(p_user,'Ваш аккаунт разморожен');
end; $$;
create or replace function public.sync_member_freeze_marker() returns trigger language plpgsql security definer set search_path='' as $$
declare active_now boolean;
begin
 active_now:=new.lifted_at is null and (new.until is null or new.until>now());
 update public.member_profiles set is_frozen=active_now,frozen_until=case when active_now then new.until else null end,updated_at=now() where user_id=new.user_id;
 return new;
end; $$;
revoke all on function public.sync_member_freeze_marker() from public,anon,authenticated;
create trigger sync_member_freeze_marker after insert or update of until,lifted_at on public.user_blocks for each row execute function public.sync_member_freeze_marker();
update public.member_profiles mp set is_frozen=exists(select 1 from public.user_blocks b where b.user_id=mp.user_id and b.lifted_at is null and (b.until is null or b.until>now())),
 frozen_until=(select b.until from public.user_blocks b where b.user_id=mp.user_id and b.lifted_at is null and (b.until is null or b.until>now()) order by b.created_at desc limit 1);