drop policy if exists nt_all on public.notifications;
drop policy if exists nt_sel on public.notifications;
drop policy if exists nt_upd on public.notifications;
create policy nt_sel on public.notifications
for select to authenticated
using (user_id = (select auth.uid()));

create policy nt_upd on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function public.guard_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception 'Уведомление можно только отметить прочитанным';
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_notification_t on public.notifications;
create trigger guard_notification_t
before update on public.notifications
for each row execute function public.guard_notification();

create or replace function public.guard_feedback_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_name text;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception 'Обращение можно отправить только от своего аккаунта';
  end if;
  if length(trim(coalesce(new.topic, ''))) < 3
     or length(trim(coalesce(new.message, ''))) < 3 then
    raise exception 'Укажите тему и сообщение не короче трёх символов';
  end if;
  select full_name into v_name from public.profiles where id = new.user_id;
  new.user_name := coalesce(v_name, 'Пользователь');
  new.status := 'new';
  new.reply := null;
  new.created_at := now();
  return new;
end;
$function$;

drop trigger if exists guard_feedback_insert_t on public.feedback;
create trigger guard_feedback_insert_t
before insert on public.feedback
for each row execute function public.guard_feedback_insert();

create or replace function public.guard_feedback_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.user_name is distinct from old.user_name
     or new.type is distinct from old.type
     or new.topic is distinct from old.topic
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Исходный текст обращения и данные отправителя изменять нельзя';
  end if;
  return new;
end;
$function$;

drop trigger if exists guard_feedback_update_t on public.feedback;
create trigger guard_feedback_update_t
before update on public.feedback
for each row execute function public.guard_feedback_update();

revoke execute on function public.guard_notification() from public, anon, authenticated;
revoke execute on function public.guard_feedback_insert() from public, anon, authenticated;
revoke execute on function public.guard_feedback_update() from public, anon, authenticated;
