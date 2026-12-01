-- Internal in-app notifications for CLUSTER invitations and decisions.
create or replace function public.notify_cluster_staff_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  group_name text;
begin
  select name into group_name from public.business_groups where id = new.group_id;
  insert into public.notifications(user_id,title,body)
  values (
    new.user_id,
    'Приглашение в команду CLUSTER',
    'Группа «' || coalesce(group_name,'CLUSTER') || '» приглашает вас как ' ||
      case when new.role='manager' then 'менеджера' else 'наблюдателя' end ||
      '. Откройте NEXUS → CLUSTER, чтобы принять или отклонить приглашение.'
  );
  return new;
end;
$function$;

create or replace function public.notify_cluster_staff_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  group_owner uuid;
  group_name text;
begin
  if old.status is distinct from new.status and new.status in ('active','declined') then
    select owner_id,name into group_owner,group_name
    from public.business_groups where id = new.group_id;
    insert into public.notifications(user_id,title,body)
    values (
      group_owner,
      'Ответ на приглашение в CLUSTER',
      coalesce(group_name,'CLUSTER') || ': участник ' ||
        case when new.status='active' then 'принял приглашение.' else 'отклонил приглашение.' end
    );
  end if;
  return new;
end;
$function$;

create or replace function public.notify_cluster_business_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  business_owner uuid;
  business_name text;
  group_name text;
begin
  if new.status='pending' then
    select owner_id,name into business_owner,business_name
    from public.businesses where id = new.business_id;
    select name into group_name from public.business_groups where id = new.group_id;
    insert into public.notifications(user_id,title,body)
    values (
      business_owner,
      'Приглашение бизнеса в CLUSTER',
      'Бизнес «' || coalesce(business_name,'') || '» приглашён в группу «' ||
        coalesce(group_name,'CLUSTER') || '». Откройте NEXUS → CLUSTER, чтобы принять или отклонить приглашение.'
    );
  end if;
  return new;
end;
$function$;

create or replace function public.notify_cluster_business_decision()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  group_owner uuid;
  business_name text;
  group_name text;
begin
  if old.status is distinct from new.status and new.status in ('active','declined') then
    select owner_id,name into group_owner,group_name
    from public.business_groups where id = new.group_id;
    select name into business_name from public.businesses where id = new.business_id;
    insert into public.notifications(user_id,title,body)
    values (
      group_owner,
      'Ответ бизнеса на приглашение CLUSTER',
      'Бизнес «' || coalesce(business_name,'') || '» ' ||
        case when new.status='active' then 'принял приглашение в «' else 'отклонил приглашение в «' end ||
        coalesce(group_name,'CLUSTER') || '».'
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists cluster_staff_invite_notification_t on public.business_group_staff;
create trigger cluster_staff_invite_notification_t
after insert on public.business_group_staff
for each row execute function public.notify_cluster_staff_invite();

drop trigger if exists cluster_staff_decision_notification_t on public.business_group_staff;
create trigger cluster_staff_decision_notification_t
after update of status on public.business_group_staff
for each row execute function public.notify_cluster_staff_decision();

drop trigger if exists cluster_business_invite_notification_t on public.business_group_members;
create trigger cluster_business_invite_notification_t
after insert on public.business_group_members
for each row execute function public.notify_cluster_business_invite();

drop trigger if exists cluster_business_decision_notification_t on public.business_group_members;
create trigger cluster_business_decision_notification_t
after update of status on public.business_group_members
for each row execute function public.notify_cluster_business_decision();

revoke execute on function public.notify_cluster_staff_invite() from public, anon, authenticated;
revoke execute on function public.notify_cluster_staff_decision() from public, anon, authenticated;
revoke execute on function public.notify_cluster_business_invite() from public, anon, authenticated;
revoke execute on function public.notify_cluster_business_decision() from public, anon, authenticated;
