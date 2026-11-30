create or replace function public.guard_business()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if coalesce(current_setting('synqre.sys', true), '') <> '1' then
    if tg_op = 'INSERT' then
      if new.slug is null or new.slug !~ '^[a-z0-9][a-z0-9-]{2,63}
      new.verified := false;
      new.boost_until := null;
      new.promo_until := null;
      new.design_until := null;
      new.extra_promos := 0;
    else
      if new.id is distinct from old.id
         or new.slug is distinct from old.slug
         or new.created_at is distinct from old.created_at
         or new.status is distinct from old.status
         or new.owner_id is distinct from old.owner_id
         or new.verified is distinct from old.verified
         or new.boost_until is distinct from old.boost_until
         or new.promo_until is distinct from old.promo_until
         or new.design_until is distinct from old.design_until
         or new.extra_promos is distinct from old.extra_promos then
        raise exception 'Недостаточно прав';
      end if;
    end if;
  end if;
  return new;
end;
$function$; then
        raise exception 'Некорректная ссылка бизнеса';
      end if;
      new.created_at := now();
      new.status := 'pending';
      new.owner_id := auth.uid();
      new.verified := false;
      new.boost_until := null;
      new.promo_until := null;
      new.design_until := null;
      new.extra_promos := 0;
    else
      if new.id is distinct from old.id
         or new.slug is distinct from old.slug
         or new.created_at is distinct from old.created_at
         or new.status is distinct from old.status
         or new.owner_id is distinct from old.owner_id
         or new.verified is distinct from old.verified
         or new.boost_until is distinct from old.boost_until
         or new.promo_until is distinct from old.promo_until
         or new.design_until is distinct from old.design_until
         or new.extra_promos is distinct from old.extra_promos then
        raise exception 'Недостаточно прав';
      end if;
    end if;
  end if;
  return new;
end;
$function$;