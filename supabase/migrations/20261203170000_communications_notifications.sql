-- Communication improvements: notification inbox, waitlist status, and scheduled booking reminders.

create or replace function public.notify_booking_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $booking_notifications$
declare
  v_owner uuid;
  v_business_name text;
  v_status text;
  v_team_title text;
  v_team_body text;
begin
  select owner_id,name into v_owner,v_business_name
  from public.businesses where id=new.business_id;

  if tg_op='INSERT' then
    v_team_title := 'Новая запись';
    v_team_body := coalesce(new.client_name,'Клиент') || ' записался на услугу «' || coalesce(new.svc_name,'Услуга') || '». Откройте календарь SYNCORE.';
    if v_owner is not null then
      insert into public.notifications(user_id,title,body)
      values(v_owner,'Новая запись: ' || coalesce(new.svc_name,'Услуга'),v_team_body);
    end if;
    if auth.uid() is distinct from new.client_id then
      insert into public.notifications(user_id,title,body)
      values(new.client_id,'Новая запись от бизнеса','Для вас создана запись «' || coalesce(new.svc_name,'Услуга') || '» в бизнесе «' || coalesce(v_business_name,'') || '». Она ожидает подтверждения.');
    end if;
  elsif new.starts_at is distinct from old.starts_at then
    if auth.uid()=new.client_id then
      v_team_title := 'Клиент перенёс запись';
      v_team_body := coalesce(new.client_name,'Клиент') || ' перенёс запись «' || coalesce(new.svc_name,'Услуга') || '». Проверьте новое время.';
      if v_owner is not null then
        insert into public.notifications(user_id,title,body) values(v_owner,v_team_title,v_team_body);
      end if;
    else
      v_team_title := 'Время записи изменено';
      v_team_body := 'Время вашей записи «' || coalesce(new.svc_name,'Услуга') || '» в бизнесе «' || coalesce(v_business_name,'') || '» изменено. Проверьте детали в профиле.';
      insert into public.notifications(user_id,title,body) values(new.client_id,v_team_title,v_team_body);
      if v_owner is not null and v_owner is distinct from auth.uid() then
        insert into public.notifications(user_id,title,body) values(v_owner,'Запись перенесена сотрудником',coalesce(new.svc_name,'Услуга') || ': время изменено.');
      end if;
    end if;
  elsif new.status is distinct from old.status then
    v_status := case new.status
      when 'confirmed' then 'подтверждена'
      when 'cancelled' then 'отменена'
      when 'done' then 'завершена'
      when 'rejected' then 'отклонена'
      else new.status
    end;
    if auth.uid()=new.client_id then
      v_team_title := 'Клиент изменил запись';
      v_team_body := 'Клиент ' || coalesce(new.client_name,'') || ': запись «' || coalesce(new.svc_name,'Услуга') || '» — ' || v_status || '.';
      if v_owner is not null then
        insert into public.notifications(user_id,title,body) values(v_owner,v_team_title,v_team_body);
      end if;
    else
      if new.status='done' then
        v_team_title := 'Посещение завершено';
        v_team_body := 'Спасибо за визит в «' || coalesce(v_business_name,'бизнес') || '»! Будем благодарны за отзыв о посещении.';
      else
        v_team_title := 'Статус записи изменён';
        v_team_body := 'Ваша запись «' || coalesce(new.svc_name,'Услуга') || '»: ' || v_status || '.';
      end if;
      insert into public.notifications(user_id,title,body) values(new.client_id,v_team_title,v_team_body);
      if v_owner is not null and v_owner is distinct from auth.uid() then
        insert into public.notifications(user_id,title,body) values(v_owner,'Изменение статуса записи',coalesce(new.svc_name,'Услуга') || ': ' || v_status || '.');
      end if;
    end if;
  end if;

  if v_team_title is not null then
    insert into public.notifications(user_id,title,body)
    select m.user_id,v_team_title,v_team_body
    from public.syncore_members m
    where m.business_id=new.business_id
      and m.status='active'
      and m.user_id is distinct from v_owner
      and m.user_id is distinct from auth.uid()
      and m.user_id is distinct from new.client_id
      and (m.permissions @> array['schedule.manage']::text[] or m.employee_id=new.employee_id);
  end if;
  return new;
end;
$booking_notifications$;

revoke execute on function public.notify_booking_event() from public,anon,authenticated;

create or replace function public.notify_waitlist_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $waitlist_notifications$
declare
  v_business_name text;
  v_service_name text;
  v_status text;
begin
  if new.status is not distinct from old.status then return new; end if;
  select name into v_business_name from public.businesses where id=new.business_id;
  select name into v_service_name from public.services where id=new.service_id;
  v_status := case new.status
    when 'contacted' then 'Бизнес связался с вами по поводу свободного времени.'
    when 'booked' then 'Бизнес отметил, что запись по вашей заявке создана.'
    when 'cancelled' then 'Заявка в листе ожидания отменена.'
    else 'Статус заявки изменён.'
  end;
  insert into public.notifications(user_id,title,body)
  values(new.client_id,'Обновление листа ожидания',coalesce(v_business_name,'Бизнес SYNQR') || ' · ' || coalesce(v_service_name,'Услуга') || ': ' || v_status);
  return new;
end;
$waitlist_notifications$;
drop trigger if exists booking_waitlist_status_notification on public.booking_waitlist;
create trigger booking_waitlist_status_notification
after update of status on public.booking_waitlist
for each row execute function public.notify_waitlist_status();
revoke execute on function public.notify_waitlist_status() from public,anon,authenticated;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create table if not exists private.booking_reminder_log (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  reminder_type text not null check(reminder_type in ('24h','2h')),
  sent_at timestamptz not null default now(),
  primary key(booking_id,recipient_id,reminder_type)
);
alter table private.booking_reminder_log enable row level security;
revoke all on table private.booking_reminder_log from public,anon,authenticated;

create or replace function public.dispatch_booking_reminders()
returns integer
language plpgsql
security definer
set search_path = public, private, pg_temp
as $reminder_dispatch$
declare
  v_booking record;
  v_recipient uuid;
  v_sent integer := 0;
begin
  for v_booking in
    select b.id,b.business_id,b.client_id,b.employee_id,b.svc_name,b.starts_at,
      biz.owner_id,biz.name as business_name,biz.timezone,
      reminder.reminder_type
    from public.bookings b
    join public.businesses biz on biz.id=b.business_id
    cross join (values ('24h'::text,interval '24 hours'),('2h'::text,interval '2 hours')) as reminder(reminder_type,lead_time)
    where b.status='confirmed'
      and (
        (reminder.reminder_type='24h' and b.starts_at>now()+interval '23 hours 45 minutes' and b.starts_at<=now()+interval '24 hours 15 minutes')
        or
        (reminder.reminder_type='2h' and b.starts_at>now()+interval '1 hour 45 minutes' and b.starts_at<=now()+interval '2 hours 15 minutes')
      )
  loop
    for v_recipient in
      select distinct recipient_id from (
        select v_booking.client_id as recipient_id
        union all select v_booking.owner_id
        union all
        select m.user_id from public.syncore_members m
        where m.business_id=v_booking.business_id and m.status='active'
          and (m.permissions @> array['schedule.manage']::text[] or m.employee_id=v_booking.employee_id)
      ) recipients where recipient_id is not null
    loop
      insert into private.booking_reminder_log(booking_id,recipient_id,reminder_type)
      values(v_booking.id,v_recipient,v_booking.reminder_type)
      on conflict do nothing;
      if found then
        insert into public.notifications(user_id,title,body)
        values(
          v_recipient,
          case when v_booking.reminder_type='24h' then 'Напоминание о записи завтра' else 'Напоминание о записи через 2 часа' end,
          case when v_recipient=v_booking.client_id
            then 'Вы записаны в «' || v_booking.business_name || '» на ' || to_char(v_booking.starts_at at time zone coalesce(v_booking.timezone,'Europe/Moscow'),'DD.MM.YYYY HH24:MI') || ' · ' || coalesce(v_booking.svc_name,'Услуга') || '.'
            else 'В бизнесе «' || v_booking.business_name || '» запись на ' || to_char(v_booking.starts_at at time zone coalesce(v_booking.timezone,'Europe/Moscow'),'DD.MM.YYYY HH24:MI') || ' · ' || coalesce(v_booking.svc_name,'Услуга') || '.'
          end
        );
        v_sent := v_sent+1;
      end if;
    end loop;
  end loop;
  return v_sent;
end;
$reminder_dispatch$;
revoke execute on function public.dispatch_booking_reminders() from public,anon,authenticated;

do $schedule_reminders$
declare
  existing_job record;
begin
  for existing_job in select jobid from cron.job where jobname='synqr-booking-reminders'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;
  perform cron.schedule('synqr-booking-reminders','*/15 * * * *','select public.dispatch_booking_reminders();');
end;
$schedule_reminders$;


-- Connect the event handler to booking writes. The function itself filters no-op updates.
drop trigger if exists bookings_notify_events on public.bookings;
create trigger bookings_notify_events
after insert or update on public.bookings
for each row execute function public.notify_booking_event();
