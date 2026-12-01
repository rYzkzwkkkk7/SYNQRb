-- SYNQR NEXUS, SYNAME and ticket conversations (additive, no existing rows are changed)

create table public.member_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  syname text not null,
  display_name text not null,
  avatar_url text,
  cover_url text,
  bio text not null default '',
  visibility text not null default 'public' check (visibility in ('public','private')),
  allow_requests boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_profiles_syname_format check (syname = lower(syname) and syname ~ '^[a-z0-9_]{3,24}$')
);
create unique index member_profiles_syname_unique on public.member_profiles (lower(syname));
alter table public.member_profiles enable row level security;
grant select on public.member_profiles to anon, authenticated;
grant insert, update on public.member_profiles to authenticated;
create policy member_profiles_public_read on public.member_profiles for select to anon, authenticated using (visibility = 'public' or user_id = (select auth.uid()));
create policy member_profiles_insert_own on public.member_profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy member_profiles_update_own on public.member_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.nexus_links (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('loopa','fusion')),
  from_user_id uuid references public.profiles(id) on delete cascade,
  from_business_id uuid references public.businesses(id) on delete cascade,
  to_business_id uuid not null references public.businesses(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nexus_links_shape check (
    (kind = 'loopa' and from_user_id is not null and from_business_id is null)
    or (kind = 'fusion' and from_user_id is null and from_business_id is not null)
  ),
  constraint nexus_links_not_self check (from_business_id is null or from_business_id <> to_business_id)
);
create unique index nexus_loopa_unique on public.nexus_links(from_user_id,to_business_id) where kind='loopa';
create unique index nexus_fusion_unique on public.nexus_links(from_business_id,to_business_id) where kind='fusion';
create index nexus_links_target_idx on public.nexus_links(to_business_id,status);
alter table public.nexus_links enable row level security;
grant select, insert, update on public.nexus_links to authenticated;
create policy nexus_links_read_participants on public.nexus_links for select to authenticated using (
  (kind='loopa' and (from_user_id=(select auth.uid()) or exists(select 1 from public.businesses b where b.id=to_business_id and b.owner_id=(select auth.uid()))))
  or (kind='fusion' and exists(select 1 from public.businesses b where b.id in (from_business_id,to_business_id) and b.owner_id=(select auth.uid())))
);
create policy nexus_links_create_request on public.nexus_links for insert to authenticated with check (
  status='pending' and (
    (kind='loopa' and from_user_id=(select auth.uid()) and exists(select 1 from public.businesses b where b.id=to_business_id and b.status='approved' and b.owner_id <> (select auth.uid())))
    or (kind='fusion' and from_user_id is null and exists(select 1 from public.businesses s where s.id=from_business_id and s.owner_id=(select auth.uid())) and exists(select 1 from public.businesses t where t.id=to_business_id and t.status='approved'))
  )
);
create policy nexus_links_recipient_update on public.nexus_links for update to authenticated
using (status='pending' and exists(select 1 from public.businesses b where b.id=to_business_id and b.owner_id=(select auth.uid())))
with check (status in ('accepted','declined') and exists(select 1 from public.businesses b where b.id=to_business_id and b.owner_id=(select auth.uid())));

create or replace function public.guard_nexus_link() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  if tg_op='INSERT' then
    if new.kind='loopa' then
      if new.from_user_id is distinct from auth.uid() or new.from_business_id is not null
         or not exists(select 1 from public.businesses where id=new.to_business_id and status='approved' and owner_id <> auth.uid()) then
        raise exception 'Некорректный запрос LOOPA';
      end if;
    elsif new.kind='fusion' then
      if new.from_user_id is not null
         or not exists(select 1 from public.businesses where id=new.from_business_id and owner_id=auth.uid())
         or not exists(select 1 from public.businesses where id=new.to_business_id and status='approved') then
        raise exception 'Создать FUSION может только владелец исходного бизнеса';
      end if;
    else
      raise exception 'Неизвестный тип связи';
    end if;
    new.status := 'pending';
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  if new.id is distinct from old.id
     or new.kind is distinct from old.kind
     or new.from_user_id is distinct from old.from_user_id
     or new.from_business_id is distinct from old.from_business_id
     or new.to_business_id is distinct from old.to_business_id
     or old.status <> 'pending'
     or new.status not in ('accepted','declined')
     or not exists(select 1 from public.businesses where id=old.to_business_id and owner_id=auth.uid()) then
    raise exception 'Изменить запрос может только владелец бизнеса-получателя';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.guard_nexus_link() from public, anon, authenticated;
create trigger nexus_links_guard before insert or update on public.nexus_links for each row execute function public.guard_nexus_link();

create table public.business_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 64),
  description text not null default '',
  created_at timestamptz not null default now()
);
alter table public.business_groups enable row level security;
grant select, insert, update, delete on public.business_groups to authenticated;
create policy business_groups_public_read on public.business_groups for select to authenticated using (true);
create policy business_groups_create_own on public.business_groups for insert to authenticated
with check (owner_id=(select auth.uid()) and exists(select 1 from public.businesses b where b.owner_id=(select auth.uid())));
create policy business_groups_update_own on public.business_groups for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy business_groups_delete_own on public.business_groups for delete to authenticated using (owner_id=(select auth.uid()));

create table public.business_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.business_groups(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','manager','member')),
  status text not null default 'pending' check (status in ('pending','active','declined')),
  invited_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(group_id,business_id)
);
alter table public.business_group_members enable row level security;
grant select, insert, update, delete on public.business_group_members to authenticated;
create policy business_group_members_read on public.business_group_members for select to authenticated using (true);
create policy business_group_members_insert on public.business_group_members for insert to authenticated with check (
  invited_by=(select auth.uid()) and exists(select 1 from public.business_groups g where g.id=group_id and g.owner_id=(select auth.uid()))
);
create policy business_group_members_update on public.business_group_members for update to authenticated
using (status='pending' and exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())))
with check (status in ('active','declined') and exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));
create policy business_group_members_delete on public.business_group_members for delete to authenticated
using (exists(select 1 from public.business_groups g where g.id=group_id and g.owner_id=(select auth.uid())));

create or replace function public.guard_business_group_member() returns trigger
language plpgsql security definer set search_path=public as $$
declare group_owner uuid; biz_owner uuid;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select owner_id into group_owner from public.business_groups where id=new.group_id;
  select owner_id into biz_owner from public.businesses where id=new.business_id;
  if group_owner is null or biz_owner is null then raise exception 'Группа или бизнес не найдены'; end if;
  if tg_op='INSERT' then
    if new.invited_by is distinct from auth.uid() or group_owner is distinct from auth.uid() then
      raise exception 'Приглашать бизнесы может только владелец группы';
    end if;
    new.status := case when biz_owner=auth.uid() then 'active' else 'pending' end;
    new.role := case when biz_owner=auth.uid() then 'owner' else 'member' end;
    new.created_at := now();
    return new;
  end if;
  if new.id is distinct from old.id
     or new.group_id is distinct from old.group_id
     or new.business_id is distinct from old.business_id
     or new.invited_by is distinct from old.invited_by
     or old.status <> 'pending'
     or new.status not in ('active','declined')
     or biz_owner is distinct from auth.uid() then
    raise exception 'Приглашение может принять только владелец приглашённого бизнеса';
  end if;
  new.role := 'member';
  return new;
end;
$$;
revoke all on function public.guard_business_group_member() from public, anon, authenticated;
create trigger business_group_members_guard before insert or update on public.business_group_members for each row execute function public.guard_business_group_member();

create table public.feedback_messages (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null default 'user' check (sender_role in ('user','staff')),
  message text not null check (length(trim(message)) between 2 and 4000),
  telegram_button boolean not null default false,
  created_at timestamptz not null default now()
);
create index feedback_messages_ticket_created_idx on public.feedback_messages(feedback_id,created_at);
alter table public.feedback_messages enable row level security;
grant select, insert on public.feedback_messages to authenticated;
create policy feedback_messages_read_participant on public.feedback_messages for select to authenticated using (
  exists(select 1 from public.feedback f where f.id=feedback_id and (f.user_id=(select auth.uid()) or has_perm('view_complaints')))
);
create policy feedback_messages_insert_participant on public.feedback_messages for insert to authenticated with check (
  sender_id=(select auth.uid()) and exists(select 1 from public.feedback f where f.id=feedback_id and (f.user_id=(select auth.uid()) or has_perm('view_complaints')))
);
create or replace function public.guard_feedback_message() returns trigger
language plpgsql security definer set search_path=public as $$
declare ticket_owner uuid; staff boolean;
begin
  if auth.uid() is null or new.sender_id is distinct from auth.uid() then
    raise exception 'Отправитель сообщения не совпадает с текущим аккаунтом';
  end if;
  select user_id into ticket_owner from public.feedback where id=new.feedback_id;
  if ticket_owner is null then raise exception 'Обращение не найдено'; end if;
  staff := has_perm('view_complaints');
  if ticket_owner <> auth.uid() and not staff then raise exception 'Нет доступа к обращению'; end if;
  if length(trim(coalesce(new.message,''))) < 2 or length(new.message) > 4000 then
    raise exception 'Сообщение должно содержать от 2 до 4000 символов';
  end if;
  new.sender_role := case when staff and ticket_owner <> auth.uid() then 'staff' else 'user' end;
  new.telegram_button := staff and ticket_owner <> auth.uid() and coalesce(new.telegram_button,false);
  new.created_at := now();
  return new;
end;
$$;
revoke all on function public.guard_feedback_message() from public, anon, authenticated;
create trigger feedback_messages_guard before insert on public.feedback_messages for each row execute function public.guard_feedback_message();
