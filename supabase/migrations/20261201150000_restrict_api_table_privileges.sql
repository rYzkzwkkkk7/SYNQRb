-- RLS does not protect TRUNCATE, REFERENCES, or TRIGGER privileges.
-- Remove these elevated table privileges from API roles on existing and future tables.
revoke truncate, references, trigger, maintain
  on all tables in schema public
  from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

alter default privileges for role supabase_admin in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

-- Notifications are server-generated. A signed-in user may only mark their own
-- notification as read; they must not rewrite its message or create/delete it.
revoke insert, update, delete on table public.notifications from authenticated;
grant update (is_read) on table public.notifications to authenticated;
