-- Secure account deletion: removes businesses owned by the account and all dependent rows.
create unique index if not exists profiles_telegram_id_unique
  on public.profiles (telegram_id) where telegram_id is not null;

create or replace function public.delete_synqr_account(p_target_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $func$
declare
  v_actor uuid := auth.uid();
  v_actor_role text;
  v_target_role text;
  v_business_ids uuid[];
  r record;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  select role into v_actor_role from public.profiles where id = v_actor;
  select role into v_target_role from public.profiles where id = p_target_user;
  if v_target_role is null then raise exception 'Account not found'; end if;
  if v_actor <> p_target_user and v_actor_role not in ('OWNER','ADMIN') then
    raise exception 'Not allowed';
  end if;
  if v_actor <> p_target_user and v_actor_role = 'ADMIN'
     and not exists (select 1 from public.admin_permissions where user_id = v_actor and perm = 'block_users') then
    raise exception 'Missing permission: block_users';
  end if;
  if v_target_role = 'OWNER' then raise exception 'Owner account is protected'; end if;
  if v_actor_role = 'ADMIN' and v_target_role = 'ADMIN' then
    raise exception 'Administrators cannot delete another administrator';
  end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into v_business_ids
  from public.businesses where owner_id = p_target_user;

  -- Remove every business-dependent row before deleting owned business cards.
  if cardinality(v_business_ids) > 0 then
    for r in
      select distinct tc.table_schema, tc.table_name, kcu.column_name
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu
        on kcu.constraint_name=tc.constraint_name and kcu.constraint_schema=tc.constraint_schema
      join information_schema.constraint_column_usage ccu
        on ccu.constraint_name=tc.constraint_name and ccu.constraint_schema=tc.constraint_schema
      where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public'
        and ccu.table_name='businesses' and tc.table_name <> 'businesses'
    loop
      execute format('delete from %I.%I where %I = any($1)', r.table_schema, r.table_name, r.column_name)
      using v_business_ids;
    end loop;
    delete from public.businesses where id = any(v_business_ids);
  end if;

  -- Remove all remaining rows linked to the account, regardless of FK column name.
  for r in
    select distinct tc.table_schema, tc.table_name, kcu.column_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on kcu.constraint_name=tc.constraint_name and kcu.constraint_schema=tc.constraint_schema
    join information_schema.constraint_column_usage ccu
      on ccu.constraint_name=tc.constraint_name and ccu.constraint_schema=tc.constraint_schema
    where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public'
      and ccu.table_name='profiles'
      and tc.table_name not in ('profiles','businesses')
  loop
    execute format('delete from %I.%I where %I = $1', r.table_schema, r.table_name, r.column_name)
    using p_target_user;
  end loop;
  insert into public.admin_logs(message, actor)
  values ('Удалён аккаунт ' || p_target_user::text || '; удалено бизнесов: ' || cardinality(v_business_ids)::text, case when v_actor = p_target_user then null else v_actor end);
  delete from public.profiles where id = p_target_user;
end;
$func$;
revoke all on function public.delete_synqr_account(uuid) from public;
grant execute on function public.delete_synqr_account(uuid) to authenticated;
