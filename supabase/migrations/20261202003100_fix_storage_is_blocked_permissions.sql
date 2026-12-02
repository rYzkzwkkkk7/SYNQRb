-- Fix media Storage policies calling a permission-restricted block helper.
-- Keep arbitrary UUID checks service-only; expose only a self-check in a
-- non-PostgREST schema for use by Storage RLS.

drop policy if exists media_ins on storage.objects;
drop policy if exists media_update on storage.objects;

create or replace function public.block_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if public.is_blocked(auth.uid()) and not public.is_owner() then
    raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

create or replace function public.has_perm(p text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select public.is_owner()
      or (
        public.my_role() = 'ADMIN'
        and not public.is_blocked(auth.uid())
        and exists (
          select 1 from public.admin_permissions
          where user_id = auth.uid() and perm = p
        )
      )
$function$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select public.is_owner()
      or (public.my_role() = 'ADMIN' and not public.is_blocked(auth.uid()))
$function$;

drop function public.is_blocked(uuid);
create function public.is_blocked(u uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
    from public.user_blocks
    where user_id = u
      and lifted_at is null
      and (until is null or until > now())
  )
$function$;
revoke all on function public.is_blocked(uuid) from public, anon, authenticated;
grant execute on function public.is_blocked(uuid) to service_role;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_blocked()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select case
    when (select auth.uid()) is null then false
    else exists (
      select 1
      from public.user_blocks ub
      where ub.user_id = (select auth.uid())
        and ub.lifted_at is null
        and (ub.until is null or ub.until > now())
    )
  end
$function$;
revoke all on function private.is_blocked() from public, anon, authenticated;
grant execute on function private.is_blocked() to authenticated;

create policy media_ins
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not private.is_blocked()
);

create policy media_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not private.is_blocked()
)
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not private.is_blocked()
);

drop function if exists public.is_blocked();
