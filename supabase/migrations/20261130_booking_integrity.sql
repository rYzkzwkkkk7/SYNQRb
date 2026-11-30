-- Validate booking ownership, service/employee consistency and review eligibility at the database boundary.
create or replace function public.chk_booking_time()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  svc services;
  emp employees;
  biz_status text;
begin
  if tg_op = 'UPDATE' then
    if auth.uid() = old.client_id then
      if new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.employee_id is distinct from old.employee_id
         or new.client_id is distinct from old.client_id
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min then
        raise exception 'Клиент может менять только время или статус своей записи';
      end if;
    elsif is_member(old.business_id) or is_admin() then
      if new.business_id is distinct from old.business_id
         or new.service_id is distinct from old.service_id
         or new.employee_id is distinct from old.employee_id
         or new.client_id is distinct from old.client_id
         or new.starts_at is distinct from old.starts_at
         or new.ends_at is distinct from old.ends_at
         or new.price_rub is distinct from old.price_rub
         or new.duration_min is distinct from old.duration_min then
        raise exception 'Сотрудник может менять только статус записи';
      end if;
    else
      raise exception 'Нет доступа к этой записи';
    end if;

    if new.starts_at is not distinct from old.starts_at
       and new.ends_at is not distinct from old.ends_at then
      return new;
    end if;
  end if;

  if new.starts_at < now() - interval '10 minutes' then
    raise exception 'Нельзя записаться на прошедшее время';
  end if;

  select status into biz_status from businesses where id = new.business_id;
  if biz_status is distinct from 'approved' then
    raise exception 'Запись доступна только в опубликованный бизнес';
  end if;

  select * into svc
  from services
  where id = new.service_id
    and business_id = new.business_id
    and is_active = true;
  if not found then
    raise exception 'Услуга не найдена или больше недоступна';
  end if;

  if new.duration_min is distinct from svc.duration_min
     or new.price_rub is distinct from svc.price_rub
     or new.ends_at is distinct from new.starts_at + make_interval(mins => svc.duration_min) then
    raise exception 'Услуга изменилась. Обновите страницу и выберите время заново';
  end if;

  if new.employee_id is not null then
    select * into emp
    from employees
    where id = new.employee_id
      and business_id = new.business_id
      and is_active = true;
    if not found then
      raise exception 'Выбранный специалист недоступен';
    end if;
    if not exists (
      select 1 from employee_services
      where employee_id = new.employee_id and service_id = new.service_id
    ) then
      raise exception 'Специалист не оказывает выбранную услугу';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists chk_booking_time_t on public.bookings;
create trigger chk_booking_time_t
before insert or update of business_id, service_id, employee_id, starts_at, ends_at, price_rub, duration_min
on public.bookings
for each row execute function public.chk_booking_time();

create or replace function public.validate_review()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  bk bookings;
  profile_name text;
begin
  if auth.uid() is null or new.client_id <> auth.uid() then
    raise exception 'Отзыв можно оставить только от своего аккаунта';
  end if;
  if new.booking_id is null then
    raise exception 'Отзыв можно оставить только после завершённой записи';
  end if;
  select * into bk from bookings where id = new.booking_id;
  if not found
     or bk.client_id <> new.client_id
     or bk.business_id <> new.business_id
     or bk.status <> 'done' then
    raise exception 'Отзыв доступен только по вашей завершённой записи';
  end if;
  if exists (select 1 from reviews where booking_id = new.booking_id) then
    raise exception 'Отзыв по этой записи уже существует';
  end if;
  if new.rating < 1 or new.rating > 5 then
    raise exception 'Оценка должна быть от 1 до 5';
  end if;
  if length(trim(coalesce(new.comment, ''))) < 3 then
    raise exception 'Напишите отзыв не короче трёх символов';
  end if;
  select full_name into profile_name from profiles where id = new.client_id;
  new.client_name := coalesce(profile_name, new.client_name);
  return new;
end;
$$;

drop trigger if exists validate_review_t on public.reviews;
create trigger validate_review_t
before insert on public.reviews
for each row execute function public.validate_review();

revoke execute on function public.chk_booking_time() from public, anon, authenticated;
revoke execute on function public.validate_review() from public, anon, authenticated;

create unique index if not exists reviews_booking_id_unique
  on public.reviews(booking_id)
  where booking_id is not null;
