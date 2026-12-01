-- Only admins who manage user accounts may list all profiles.
-- Managing promo codes or SYNQRE does not require access to every user's
-- email, phone, Telegram ID, city, avatar, and referral code.
drop policy if exists p_sel on public.profiles;
create policy p_sel on public.profiles
for select to authenticated
using (
  id = (select auth.uid())
  or public.has_perm('block_users')
);
