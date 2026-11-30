-- Enforce blocks consistently, including admin RPCs and DELETE operations.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_owner()
    or (public.my_role() = 'ADMIN' and not public.is_blocked());
$$;

create or replace function public.has_perm(p text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_owner()
    or (
      public.my_role() = 'ADMIN'
      and not public.is_blocked()
      and exists (
        select 1 from public.admin_permissions
        where user_id = auth.uid() and perm = p
      )
    );
$$;

create or replace function public.block_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if public.is_blocked() and not public.is_owner() then
    raise exception 'Аккаунт заблокирован. Обратитесь в поддержку.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
  tables text[] := array[
    'profiles',
    'business_categories',
    'businesses',
    'business_members',
    'services',
    'employees',
    'employee_services',
    'working_hours',
    'bookings',
    'reviews',
    'favorites',
    'notifications',
    'feedback',
    'admin_logs',
    'subscriptions',
    'promotions',
    'page_views',
    'synqre_ledger',
    'synqre_perks',
    'promo_codes',
    'promo_redemptions',
    'referrals',
    'user_blocks',
    'verification_requests',
    'admin_permissions',
    'subscription_plans',
    'synqre_rules'
  ];
begin
  foreach t in array tables loop
    execute format('drop trigger if exists block_guard_t on public.%I', t);
    execute format(
      'create trigger block_guard_t before insert or update or delete on public.%I for each row execute function public.block_guard()',
      t
    );
  end loop;
end;
$$;
