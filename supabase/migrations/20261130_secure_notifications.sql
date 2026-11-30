-- Notifications are created by trusted database events, not arbitrary client inserts.
drop policy if exists nt_ins on public.notifications;

create or replace function public.notify_booking_event()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_owner uuid;
  v_status text;
begin
  select owner_id into v_owner from businesses where id = new.business_id;

  if tg_op = 'INSERT' then
    if v_owner is not null then
      insert into notifications(user_id, title)
      values (v_owner, 'Новая запись: ' || coalesce(new.svc_name, 'Услуга') || '. Откройте кабинет SYNQR.');
    end if;
    return new;
  end if;

  if new.starts_at is distinct from old.starts_at then
    if auth.uid() = new.client_id then
      if v_owner is not null then
        insert into notifications(user_id, title)
        values (v_owner, 'Клиент перенёс запись «' || coalesce(new.svc_name, 'Услуга') || '». Проверьте новое время в кабинете.');
      end if;
    else
      insert into notifications(user_id, title)
      values (new.client_id, 'Время вашей записи «' || coalesce(new.svc_name, 'Услуга') || '» изменено. Проверьте детали в профиле.');
    end if;
  elsif new.status is distinct from old.status then
    v_status := case new.status
      when 'confirmed' then 'подтверждена'
      when 'cancelled' then 'отменена'
      when 'done' then 'завершена'
      when 'rejected' then 'отклонена'
      else new.status
    end;
    if auth.uid() = new.client_id then
      if v_owner is not null then
        insert into notifications(user_id, title)
        values (v_owner, 'Клиент ' || coalesce(new.client_name, '') || ': запись «' || coalesce(new.svc_name, 'Услуга') || '» — ' || v_status || '.');
      end if;
    else
      insert into notifications(user_id, title)
      values (new.client_id, 'Ваша запись «' || coalesce(new.svc_name, 'Услуга') || '»: ' || v_status || '.');
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists notifications_booking_event on public.bookings;
create trigger notifications_booking_event
after insert or update of status, starts_at on public.bookings
for each row execute function public.notify_booking_event();

create or replace function public.notify_business_status()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_status text;
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('synqre.sys', true), '') <> '1' then
    v_status := case new.status
      when 'approved' then 'одобрена'
      when 'rejected' then 'отклонена'
      when 'blocked' then 'заблокирована'
      when 'pending' then 'отправлена на проверку'
      else new.status
    end;
    insert into notifications(user_id, title)
    values (new.owner_id, 'Статус вашей компании «' || new.name || '»: ' || v_status || '.');
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_business_status on public.businesses;
create trigger notifications_business_status
after update of status on public.businesses
for each row execute function public.notify_business_status();

create or replace function public.notify_new_review()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_owner uuid;
  v_name text;
begin
  select owner_id, name into v_owner, v_name from businesses where id = new.business_id;
  if v_owner is not null then
    insert into notifications(user_id, title)
    values (v_owner, 'Новый отзыв (' || new.rating || '★) о «' || coalesce(v_name, 'вашем бизнесе') || '».');
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_new_review on public.reviews;
create trigger notifications_new_review
after insert on public.reviews
for each row execute function public.notify_new_review();

create or replace function public.notify_feedback_reply()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.reply is distinct from old.reply and coalesce(trim(new.reply), '') <> '' then
    insert into notifications(user_id, title)
    values (new.user_id, 'Ответ на обращение «' || coalesce(new.topic, 'SYNQR Feedback') || '».');
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_feedback_reply on public.feedback;
create trigger notifications_feedback_reply
after update of reply on public.feedback
for each row execute function public.notify_feedback_reply();

-- Trigger-only functions are not callable from the Data API roles.
revoke execute on function public.notify_booking_event() from public, anon, authenticated;
revoke execute on function public.notify_business_status() from public, anon, authenticated;
revoke execute on function public.notify_new_review() from public, anon, authenticated;
revoke execute on function public.notify_feedback_reply() from public, anon, authenticated;
