-- Immutable record of legal document acceptance at account creation.
create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_key text not null check (document_key in ('terms','rules','privacy','personal-data-consent')),
  document_version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, document_key, document_version)
);

alter table public.legal_acceptances enable row level security;
revoke all on public.legal_acceptances from anon, authenticated;
grant select on public.legal_acceptances to authenticated;

create policy legal_acceptances_read_own
on public.legal_acceptances
for select
to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.record_legal_acceptances()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted jsonb;
  doc text;
  version_value text;
begin
  accepted := new.raw_user_meta_data -> 'synqr_legal_acceptances';
  if accepted is null or jsonb_typeof(accepted) <> 'object' then
    return new;
  end if;

  foreach doc in array array['terms','rules','privacy','personal-data-consent'] loop
    version_value := accepted ->> doc;
    if version_value is not null and length(version_value) between 1 and 20 then
      insert into public.legal_acceptances(user_id, document_key, document_version)
      values (new.id, doc, version_value)
      on conflict (user_id, document_key, document_version) do nothing;
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function public.record_legal_acceptances() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_record_legal_acceptances on auth.users;
create trigger on_auth_user_created_record_legal_acceptances
after insert on auth.users
for each row execute function public.record_legal_acceptances();
