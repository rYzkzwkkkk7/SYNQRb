create or replace function public.guard_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_system boolean := coalesce(current_setting('synqre.sys', true), '') = '1';
begin
  if not v_system then
    if new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.email is distinct from old.email
       or new.telegram_id is distinct from old.telegram_id
       or new.created_at is distinct from old.created_at
       or new.ref_code is distinct from old.ref_code then
      raise exception 'Недостаточно прав: системные поля профиля изменять нельзя';
    end if;
  end if;

  if new.role is distinct from old.role
     and old.role = 'OWNER'
     and (select count(*) from public.profiles where role = 'OWNER') <= 1 then
    raise exception 'Нельзя убрать последнего владельца';
  end if;

  return new;
end;
$function$;