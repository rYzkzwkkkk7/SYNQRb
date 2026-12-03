-- Telegram linking, per-user preferences, and scheduled notification outbox.
create unique index if not exists profiles_telegram_id_unique_idx
  on public.profiles(telegram_id) where telegram_id is not null;

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  telegram_enabled boolean not null default false,
  telegram_booking_updates boolean not null default true,
  telegram_reminders boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
grant select,insert,update on public.notification_preferences to authenticated;
drop policy if exists notification_preferences_read on public.notification_preferences;
create policy notification_preferences_read on public.notification_preferences for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists notification_preferences_insert on public.notification_preferences;
create policy notification_preferences_insert on public.notification_preferences for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists notification_preferences_update on public.notification_preferences;
create policy notification_preferences_update on public.notification_preferences for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table if not exists public.telegram_link_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null default now()+interval '10 minutes',
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.telegram_link_tokens enable row level security;
revoke all on public.telegram_link_tokens from public,anon,authenticated;
grant select,insert,update,delete on public.telegram_link_tokens to service_role;

create table if not exists public.telegram_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  notification_id uuid references public.notifications(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete cascade,
  kind text not null check (kind in ('event','reminder_24h','reminder_2h')),
  message text not null check (length(message) between 1 and 4096),
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create unique index if not exists telegram_outbox_notification_idx on public.telegram_notification_outbox(notification_id) where notification_id is not null;
create unique index if not exists telegram_outbox_booking_reminder_idx on public.telegram_notification_outbox(booking_id,user_id,kind) where booking_id is not null;
create index if not exists telegram_outbox_pending_idx on public.telegram_notification_outbox(status,next_attempt_at,created_at);
alter table public.telegram_notification_outbox enable row level security;
revoke all on public.telegram_notification_outbox from public,anon,authenticated;
grant select,insert,update on public.telegram_notification_outbox to service_role;

create or replace function public.guard_profile_telegram_id()
returns trigger language plpgsql set search_path=public,pg_temp as $telegram_guard$
begin
  if new.telegram_id is distinct from old.telegram_id and coalesce(current_setting('synqr.telegram_link',true),'') <> '1' then
    raise exception 'Telegram можно подключить только через подтверждение бота SYNQR';
  end if;
  return new;
end;
$telegram_guard$;
drop trigger if exists guard_profile_telegram_id_t on public.profiles;
create trigger guard_profile_telegram_id_t before update of telegram_id on public.profiles for each row execute function public.guard_profile_telegram_id();
revoke execute on function public.guard_profile_telegram_id() from public,anon,authenticated;

create or replace function public.create_telegram_link_token()
returns text language plpgsql security definer set search_path=public,pg_temp as $telegram_token$
declare v_token text := gen_random_uuid()::text;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация' using errcode='42501'; end if;
  delete from public.telegram_link_tokens where user_id=auth.uid() and used_at is null;
  insert into public.telegram_link_tokens(user_id,token_hash,expires_at) values(auth.uid(),md5(v_token),now()+interval '10 minutes');
  return v_token;
end;
$telegram_token$;
revoke execute on function public.create_telegram_link_token() from public,anon;
grant execute on function public.create_telegram_link_token() to authenticated;

create or replace function public.consume_telegram_link_token(p_token text,p_telegram_id bigint)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $telegram_consume$
declare v_user_id uuid;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Доступ запрещён' using errcode='42501'; end if;
  if coalesce(length(trim(p_token)),0)<20 or p_telegram_id is null or p_telegram_id<=0 then raise exception 'Некорректные данные подключения' using errcode='22023'; end if;
  select user_id into v_user_id from public.telegram_link_tokens where token_hash=md5(p_token) and used_at is null and expires_at>now() for update;
  if v_user_id is null then raise exception 'Ссылка истекла или уже использована' using errcode='22023'; end if;
  perform set_config('synqr.telegram_link','1',true);
  update public.profiles set telegram_id=p_telegram_id where id=v_user_id;
  update public.telegram_link_tokens set used_at=now() where token_hash=md5(p_token);
  return v_user_id;
end;
$telegram_consume$;
revoke execute on function public.consume_telegram_link_token(text,bigint) from public,anon,authenticated;
grant execute on function public.consume_telegram_link_token(text,bigint) to service_role;

create or replace function public.unlink_telegram_account()
returns boolean language plpgsql security definer set search_path=public,pg_temp as $telegram_unlink$
begin
  if auth.uid() is null then raise exception 'Требуется авторизация' using errcode='42501'; end if;
  perform set_config('synqr.telegram_link','1',true);
  update public.profiles set telegram_id=null where id=auth.uid();
  update public.notification_preferences set telegram_enabled=false,updated_at=now() where user_id=auth.uid();
  return true;
end;
$telegram_unlink$;
revoke execute on function public.unlink_telegram_account() from public,anon;
grant execute on function public.unlink_telegram_account() to authenticated;

create or replace function public.enqueue_telegram_notification()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $telegram_event$
begin
  insert into public.telegram_notification_outbox(user_id,notification_id,kind,message)
  select new.user_id,new.id,'event',left(concat_ws(E'\n',new.title,new.body),4096)
  from public.profiles p join public.notification_preferences pref on pref.user_id=p.id
  where p.id=new.user_id and p.telegram_id is not null and pref.telegram_enabled and pref.telegram_booking_updates
  on conflict do nothing;
  return new;
end;
$telegram_event$;
drop trigger if exists enqueue_telegram_notification_t on public.notifications;
create trigger enqueue_telegram_notification_t after insert on public.notifications for each row execute function public.enqueue_telegram_notification();
revoke execute on function public.enqueue_telegram_notification() from public,anon,authenticated;

create or replace function public.enqueue_due_telegram_reminders(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path=public,pg_temp as $telegram_reminders$
declare v_count integer := 0; v_added integer := 0;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Доступ запрещён' using errcode='42501'; end if;
  insert into public.telegram_notification_outbox(user_id,booking_id,kind,message)
  select b.client_id,b.id,'reminder_24h',left('Напоминание SYNQR: завтра запись в «'||coalesce(biz.name,'бизнес')||'» — '||coalesce(b.svc_name,'услуга')||', '||to_char(b.starts_at at time zone coalesce(biz.timezone,'Europe/Moscow'),'DD.MM.YYYY HH24:MI')||'.',4096)
  from public.bookings b join public.businesses biz on biz.id=b.business_id join public.profiles p on p.id=b.client_id join public.notification_preferences pref on pref.user_id=p.id
  where b.status in ('pending','confirmed') and p.telegram_id is not null and pref.telegram_enabled and pref.telegram_reminders
    and b.starts_at>=p_now+interval '23 hours 55 minutes' and b.starts_at<p_now+interval '24 hours 5 minutes'
  on conflict do nothing;
  get diagnostics v_added = row_count; v_count := v_count+v_added;
  insert into public.telegram_notification_outbox(user_id,booking_id,kind,message)
  select b.client_id,b.id,'reminder_2h',left('Напоминание SYNQR: запись в «'||coalesce(biz.name,'бизнес')||'» через 2 часа — '||coalesce(b.svc_name,'услуга')||', '||to_char(b.starts_at at time zone coalesce(biz.timezone,'Europe/Moscow'),'DD.MM.YYYY HH24:MI')||'.',4096)
  from public.bookings b join public.businesses biz on biz.id=b.business_id join public.profiles p on p.id=b.client_id join public.notification_preferences pref on pref.user_id=p.id
  where b.status in ('pending','confirmed') and p.telegram_id is not null and pref.telegram_enabled and pref.telegram_reminders
    and b.starts_at>=p_now+interval '1 hour 55 minutes' and b.starts_at<p_now+interval '2 hours 5 minutes'
  on conflict do nothing;
  get diagnostics v_added = row_count; v_count := v_count+v_added;
  return v_count;
end;
$telegram_reminders$;
revoke execute on function public.enqueue_due_telegram_reminders(timestamptz) from public,anon,authenticated;
grant execute on function public.enqueue_due_telegram_reminders(timestamptz) to service_role;

create or replace function public.claim_telegram_outbox(p_limit integer default 50)
returns table(id uuid,telegram_id bigint,message text)
language plpgsql security definer set search_path=public,pg_temp as $telegram_claim$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Доступ запрещён' using errcode='42501'; end if;
  update public.telegram_notification_outbox set status='failed',last_error='Worker не завершил отправку после пяти попыток'
  where status='sending' and claimed_at<now()-interval '10 minutes' and attempts>=5;
  return query
  with picked as (
    select o.id from public.telegram_notification_outbox o
    join public.profiles p on p.id=o.user_id
    join public.notification_preferences pref on pref.user_id=o.user_id
    where ((o.status in ('pending','failed') and o.next_attempt_at<=now()) or (o.status='sending' and o.claimed_at<now()-interval '10 minutes'))
      and o.attempts<5 and p.telegram_id is not null and pref.telegram_enabled
      and ((o.kind='event' and pref.telegram_booking_updates and o.created_at>now()-interval '7 days') or (o.kind like 'reminder_%' and pref.telegram_reminders))
      and (o.booking_id is null or exists(select 1 from public.bookings b where b.id=o.booking_id and b.status in ('pending','confirmed')))
    order by o.created_at limit greatest(1,least(coalesce(p_limit,50),100)) for update of o skip locked
  ), updated as (
    update public.telegram_notification_outbox o set status='sending',attempts=o.attempts+1,claimed_at=now()
    from picked p where o.id=p.id returning o.id,o.user_id,o.message
  )
  select u.id,p.telegram_id,u.message from updated u join public.profiles p on p.id=u.user_id;
end;
$telegram_claim$;
revoke execute on function public.claim_telegram_outbox(integer) from public,anon,authenticated;
grant execute on function public.claim_telegram_outbox(integer) to service_role;

create or replace function public.finish_telegram_outbox(p_id uuid,p_success boolean,p_error text default null)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $telegram_finish$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Доступ запрещён' using errcode='42501'; end if;
  update public.telegram_notification_outbox
  set status=case when p_success then 'sent' when attempts>=5 then 'failed' else 'pending' end,
      sent_at=case when p_success then now() else sent_at end,
      last_error=case when p_success then null else left(coalesce(p_error,'Ошибка отправки'),500) end,
      next_attempt_at=case when p_success then next_attempt_at else now()+make_interval(mins=>greatest(5,attempts*5)) end,
      claimed_at=null
  where id=p_id and status='sending';
  return found;
end;
$telegram_finish$;
revoke execute on function public.finish_telegram_outbox(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.finish_telegram_outbox(uuid,boolean,text) to service_role;

create or replace function public.set_notification_preferences_updated_at()
returns trigger language plpgsql set search_path=public,pg_temp as $notification_prefs$
begin new.updated_at:=now(); return new; end;
$notification_prefs$;
drop trigger if exists notification_preferences_updated_at on public.notification_preferences;
create trigger notification_preferences_updated_at before update on public.notification_preferences for each row execute function public.set_notification_preferences_updated_at();
revoke execute on function public.set_notification_preferences_updated_at() from public,anon,authenticated;
