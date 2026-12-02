create table if not exists public.user_hidden_entities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid references auth.users(id) on delete cascade,
  target_business_id uuid references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_hidden_entities_exactly_one_target check ((target_user_id is not null)::int + (target_business_id is not null)::int = 1),
  constraint user_hidden_entities_not_self check (target_user_id is null or target_user_id <> owner_id)
);
create unique index if not exists user_hidden_entities_user_unique on public.user_hidden_entities(owner_id,target_user_id) where target_user_id is not null;
create unique index if not exists user_hidden_entities_business_unique on public.user_hidden_entities(owner_id,target_business_id) where target_business_id is not null;
create index if not exists user_hidden_entities_target_user_idx on public.user_hidden_entities(target_user_id) where target_user_id is not null;
create index if not exists user_hidden_entities_target_business_idx on public.user_hidden_entities(target_business_id) where target_business_id is not null;
alter table public.user_hidden_entities enable row level security;
revoke all on public.user_hidden_entities from anon, public;
grant select,insert,delete on public.user_hidden_entities to authenticated;
create policy user_hidden_entities_select_own on public.user_hidden_entities for select to authenticated using (owner_id=(select auth.uid()));
create policy user_hidden_entities_insert_own on public.user_hidden_entities for insert to authenticated with check (
 owner_id=(select auth.uid()) and (target_user_id is null or target_user_id<>(select auth.uid()))
 and (target_business_id is null or exists(select 1 from public.businesses b where b.id=target_business_id and b.owner_id<>(select auth.uid())))
);
create policy user_hidden_entities_delete_own on public.user_hidden_entities for delete to authenticated using (owner_id=(select auth.uid()));
drop policy if exists member_profiles_public_read on public.member_profiles;
create policy member_profiles_public_read on public.member_profiles for select to anon,authenticated
 using (visibility='public' or user_id=(select auth.uid()) or (select public.has_perm('block_users')));
create policy businesses_respect_personal_hides on public.businesses as restrictive for select to authenticated using (
 not exists(select 1 from public.user_hidden_entities h where h.owner_id=(select auth.uid()) and (h.target_business_id=businesses.id or h.target_user_id=businesses.owner_id))
);
create policy member_profiles_respect_personal_hides on public.member_profiles as restrictive for select to authenticated using (
 not exists(select 1 from public.user_hidden_entities h where h.owner_id=(select auth.uid()) and h.target_user_id=member_profiles.user_id)
);
create policy nexus_links_respect_personal_hides on public.nexus_links as restrictive for select to authenticated using (
 not exists(select 1 from public.user_hidden_entities h where h.owner_id=(select auth.uid()) and (
 (h.target_user_id is not null and h.target_user_id=nexus_links.from_user_id) or
 (h.target_business_id is not null and h.target_business_id in (nexus_links.from_business_id,nexus_links.to_business_id))
 ))
);
create or replace function private.guard_nexus_hidden_entities() returns trigger language plpgsql security definer set search_path='' as $$
declare source_owner uuid; target_owner uuid;
begin
 if new.kind='loopa' then
  source_owner:=new.from_user_id;
  select b.owner_id into target_owner from public.businesses b where b.id=new.to_business_id;
  if exists(select 1 from public.user_hidden_entities h where (h.owner_id=source_owner and h.target_business_id=new.to_business_id) or (h.owner_id=target_owner and h.target_user_id=source_owner)) then
   raise exception 'Нельзя отправить предложение NEXUS: одна из сторон заблокировала взаимодействие';
  end if;
 elsif new.kind='fusion' then
  select b.owner_id into source_owner from public.businesses b where b.id=new.from_business_id;
  select b.owner_id into target_owner from public.businesses b where b.id=new.to_business_id;
  if exists(select 1 from public.user_hidden_entities h where (h.owner_id=source_owner and h.target_business_id=new.to_business_id) or (h.owner_id=target_owner and h.target_business_id=new.from_business_id)) then
   raise exception 'Нельзя отправить предложение NEXUS: одна из сторон заблокировала взаимодействие';
  end if;
 end if;
 return new;
end; $$;
revoke all on function private.guard_nexus_hidden_entities() from public,anon,authenticated;
create trigger guard_nexus_hidden_entities before insert or update on public.nexus_links for each row execute function private.guard_nexus_hidden_entities();
create or replace function public.admin_block_user(p_user uuid,p_reason text,p_days integer default null) returns void language plpgsql security definer set search_path='' as $$
declare target_role text;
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
 update public.user_blocks set lifted_at=now(),lifted_by=auth.uid() where user_id=p_user and lifted_at is null;
 insert into public.user_blocks(user_id,reason,until,blocked_by) values(p_user,trim(p_reason),case when p_days is null then null else now()+make_interval(days=>p_days) end,auth.uid());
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
 perform public.log_admin('Разморозка аккаунта '||p_user::text);
 insert into public.notifications(user_id,title) values(p_user,'Ваш аккаунт разморожен');
end; $$;