-- Owner-only registry for isolated ordinary test accounts.
create table if not exists public.owner_test_accounts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('CLIENT','BUSINESS')),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, role)
);
alter table public.owner_test_accounts enable row level security;
revoke all on table public.owner_test_accounts from anon, authenticated;
grant all on table public.owner_test_accounts to service_role;
comment on table public.owner_test_accounts is 'Private mapping for OWNER-managed isolated test identities; accessible only to service_role.';
