-- Tighten NEXUS invitations and make support follow-ups visible to staff.
drop policy if exists business_groups_create_own on public.business_groups;
create policy business_groups_create_own on public.business_groups for insert to authenticated
with check (
  owner_id=(select auth.uid())
  and exists(select 1 from public.businesses b where b.owner_id=(select auth.uid()) and b.status='approved')
);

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
         or not exists(select 1 from public.businesses where id=new.from_business_id and owner_id=auth.uid() and status='approved')
         or not exists(select 1 from public.businesses where id=new.to_business_id and status='approved') then
        raise exception 'FUSION доступен только опубликованным бизнесам';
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

create or replace function public.guard_business_group_member() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  group_owner uuid;
  biz_owner uuid;
  biz_status text;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select owner_id into group_owner from public.business_groups where id=new.group_id;
  select owner_id,status into biz_owner,biz_status from public.businesses where id=new.business_id;
  if group_owner is null or biz_owner is null then raise exception 'Группа или бизнес не найдены'; end if;
  if tg_op='INSERT' then
    if new.invited_by is distinct from auth.uid() or group_owner is distinct from auth.uid() then
      raise exception 'Приглашать бизнесы может только владелец группы';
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
$$;

create or replace function public.guard_feedback_message() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  ticket_owner uuid;
  ticket_status text;
  staff boolean;
begin
  if auth.uid() is null or new.sender_id is distinct from auth.uid() then
    raise exception 'Отправитель сообщения не совпадает с текущим аккаунтом';
  end if;
  select user_id,status into ticket_owner,ticket_status from public.feedback where id=new.feedback_id;
  if ticket_owner is null then raise exception 'Обращение не найдено'; end if;
  if ticket_status='closed' then raise exception 'Обращение закрыто. Создайте новое, если вопрос снова актуален.'; end if;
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

create or replace function public.sync_feedback_message_status() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.sender_role='user' then
    update public.feedback set status='new' where id=new.feedback_id and status <> 'closed';
  end if;
  return new;
end;
$$;
revoke all on function public.sync_feedback_message_status() from public, anon, authenticated;
drop trigger if exists feedback_messages_status on public.feedback_messages;
create trigger feedback_messages_status after insert on public.feedback_messages
for each row execute function public.sync_feedback_message_status();
