-- Group-level staff roles: managers can invite businesses into a CLUSTER,
-- while viewers can only read group composition. Neither role grants access
-- to underlying business customers, bookings, finances, or staff records.
create table if not exists public.business_group_staff (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.business_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('manager','viewer')),
  status text not null default 'pending' check (status in ('pending','active','declined')),
  invited_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (group_id,user_id)
);

alter table public.business_group_staff enable row level security;
grant select,insert,update,delete on public.business_group_staff to authenticated;

drop policy if exists cluster_staff_read on public.business_group_staff;
create policy cluster_staff_read on public.business_group_staff
for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.business_groups g
    where g.id = business_group_staff.group_id
      and g.owner_id = (select auth.uid())
  )
);

drop policy if exists cluster_staff_insert on public.business_group_staff;
create policy cluster_staff_insert on public.business_group_staff
for insert to authenticated
with check (
  invited_by = (select auth.uid())
  and user_id <> (select auth.uid())
  and exists (
    select 1 from public.business_groups g
    where g.id = business_group_staff.group_id
      and g.owner_id = (select auth.uid())
  )
);

drop policy if exists cluster_staff_update on public.business_group_staff;
create policy cluster_staff_update on public.business_group_staff
for update to authenticated
using (
  user_id = (select auth.uid()) and status = 'pending'
  or exists (
    select 1 from public.business_groups g
    where g.id = business_group_staff.group_id
      and g.owner_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid()) and status in ('active','declined')
  or exists (
    select 1 from public.business_groups g
    where g.id = business_group_staff.group_id
      and g.owner_id = (select auth.uid())
  )
);

drop policy if exists cluster_staff_delete on public.business_group_staff;
create policy cluster_staff_delete on public.business_group_staff
for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.business_groups g
    where g.id = business_group_staff.group_id
      and g.owner_id = (select auth.uid())
  )
);

create or replace function public.guard_business_group_staff()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  group_owner uuid;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select owner_id into group_owner from public.business_groups where id = new.group_id;
  if group_owner is null then raise exception 'Группа не найдена'; end if;

  if tg_op = 'INSERT' then
    if group_owner is distinct from auth.uid()
       or new.invited_by is distinct from auth.uid()
       or new.user_id = auth.uid() then
      raise exception 'Добавлять участников команды может только владелец CLUSTER';
    end if;
    new.status := 'pending';
    new.created_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.group_id is distinct from old.group_id
     or new.user_id is distinct from old.user_id
     or new.invited_by is distinct from old.invited_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Нельзя менять данные приглашения';
  end if;

  if auth.uid() = old.user_id and old.status = 'pending' then
    if new.status not in ('active','declined') or new.role is distinct from old.role then
      raise exception 'Можно только принять или отклонить приглашение';
    end if;
    return new;
  end if;

  if group_owner = auth.uid() and old.status = 'active' then
    if new.status is distinct from old.status then
      raise exception 'Для отзыва доступа удалите участника команды';
    end if;
    if new.role not in ('manager','viewer') then
      raise exception 'Неизвестная роль участника';
    end if;
    return new;
  end if;

  raise exception 'Недостаточно прав для изменения участника CLUSTER';
end;
$function$;

drop trigger if exists guard_business_group_staff_t on public.business_group_staff;
create trigger guard_business_group_staff_t
before insert or update on public.business_group_staff
for each row execute function public.guard_business_group_staff();

drop policy if exists business_group_members_insert on public.business_group_members;
create policy business_group_members_insert on public.business_group_members
for insert to authenticated
with check (
  invited_by = (select auth.uid())
  and (
    exists (
      select 1 from public.business_groups g
      where g.id = business_group_members.group_id
        and g.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.business_group_staff s
      where s.group_id = business_group_members.group_id
        and s.user_id = (select auth.uid())
        and s.role = 'manager'
        and s.status = 'active'
    )
  )
);

drop policy if exists business_group_members_delete on public.business_group_members;
create policy business_group_members_delete on public.business_group_members
for delete to authenticated
using (
  exists (
    select 1 from public.business_groups g
    where g.id = business_group_members.group_id
      and g.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.businesses b
    where b.id = business_group_members.business_id
      and b.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.business_group_staff s
    where s.group_id = business_group_members.group_id
      and s.user_id = (select auth.uid())
      and s.role = 'manager'
      and s.status = 'active'
  )
);

drop policy if exists business_group_members_read on public.business_group_members;
create policy business_group_members_read on public.business_group_members
for select to authenticated
using (
  exists (
    select 1 from public.business_groups g
    where g.id = business_group_members.group_id
      and g.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.businesses b
    where b.id = business_group_members.business_id
      and b.owner_id = (select auth.uid())
  )
  or exists (
    select 1 from public.business_group_staff s
    where s.group_id = business_group_members.group_id
      and s.user_id = (select auth.uid())
      and s.status = 'active'
  )
);

create or replace function public.guard_business_group_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  group_owner uuid;
  biz_owner uuid;
  biz_status text;
  can_invite boolean;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select owner_id into group_owner from public.business_groups where id=new.group_id;
  select owner_id,status into biz_owner,biz_status from public.businesses where id=new.business_id;
  if group_owner is null or biz_owner is null then raise exception 'Группа или бизнес не найдены'; end if;

  if tg_op='INSERT' then
    select (
      group_owner = auth.uid()
      or exists (
        select 1 from public.business_group_staff s
        where s.group_id=new.group_id
          and s.user_id=auth.uid()
          and s.role='manager'
          and s.status='active'
      )
    ) into can_invite;
    if new.invited_by is distinct from auth.uid() or not can_invite then
      raise exception 'Приглашать бизнесы может владелец группы или её менеджер';
    end if;
    if biz_status <> 'approved' then raise exception 'В CLUSTER можно приглашать только опубликованные бизнесы'; end if;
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
$function$;
