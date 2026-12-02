drop policy if exists user_hidden_entities_insert_own on public.user_hidden_entities;
create policy user_hidden_entities_insert_own on public.user_hidden_entities
  for insert to authenticated
  with check (owner_id=(select auth.uid()) and (target_user_id is null or target_user_id<>(select auth.uid())));
create or replace function private.guard_user_hidden_entity()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.owner_id<>auth.uid() then raise exception 'Нельзя создавать блокировку от имени другого аккаунта'; end if;
 if new.target_user_id is not null and new.target_user_id=auth.uid() then raise exception 'Нельзя заблокировать собственный профиль'; end if;
 if new.target_business_id is not null and exists(select 1 from public.businesses b where b.id=new.target_business_id and b.owner_id=auth.uid()) then
  raise exception 'Нельзя заблокировать собственный бизнес';
 end if;
 return new;
end; $$;
revoke all on function private.guard_user_hidden_entity() from public,anon,authenticated;
drop trigger if exists guard_user_hidden_entity on public.user_hidden_entities;
create trigger guard_user_hidden_entity before insert or update on public.user_hidden_entities for each row execute function private.guard_user_hidden_entity();