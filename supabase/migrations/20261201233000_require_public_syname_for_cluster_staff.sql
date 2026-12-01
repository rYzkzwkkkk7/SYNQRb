-- Keep group invitations discoverable and user-consented through public SYNAME profiles.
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
    if not exists (
      select 1 from public.member_profiles
      where user_id = new.user_id and visibility = 'public'
    ) then
      raise exception 'Приглашать можно только участников с публичным SYNAME';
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

revoke execute on function public.guard_business_group_staff() from public, anon, authenticated;
