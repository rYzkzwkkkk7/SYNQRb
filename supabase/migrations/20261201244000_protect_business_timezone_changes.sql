-- Changing a business timezone while future appointments exist would shift
-- their displayed local times. Require active appointments to be cleared first.
create or replace function public.validate_business_timezone()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.timezone is null or not exists (
    select 1 from pg_timezone_names where name = new.timezone
  ) then
    raise exception 'Укажите корректный часовой пояс IANA, например Europe/Moscow';
  end if;

  if tg_op='UPDATE'
     and new.timezone is distinct from old.timezone
     and exists (
       select 1 from public.bookings
       where business_id=new.id
         and status in ('pending','confirmed')
         and ends_at > now()
     ) then
    raise exception 'Нельзя менять часовой пояс, пока есть будущие активные записи. Сначала перенесите или отмените их.';
  end if;

  return new;
end;
$function$;

revoke execute on function public.validate_business_timezone() from public, anon, authenticated;
