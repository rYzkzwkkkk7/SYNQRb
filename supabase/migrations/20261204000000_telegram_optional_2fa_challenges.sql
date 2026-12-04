create table if not exists public.telegram_login_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_user_id bigint not null,
  challenge_hash text not null unique,
  code_hash text not null,
  session_ciphertext text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 5),
  created_at timestamptz not null default now()
);
create index if not exists telegram_login_challenges_user_created_idx
  on public.telegram_login_challenges(user_id, created_at desc);
alter table public.telegram_login_challenges enable row level security;
revoke all on public.telegram_login_challenges from anon, authenticated, public;
grant all on public.telegram_login_challenges to service_role;
alter table public.profiles alter column telegram_2fa_enabled set default false;
update public.profiles set telegram_2fa_enabled = false where telegram_2fa_enabled is null;
