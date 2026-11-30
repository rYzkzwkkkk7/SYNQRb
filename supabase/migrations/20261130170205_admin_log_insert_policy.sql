-- Allow signed-in administrators to write audit log entries created by the admin UI.
-- Existing SELECT access remains controlled by log_staff.
drop policy if exists log_ins on public.admin_logs;
create policy log_ins
  on public.admin_logs
  for insert
  to authenticated
  with check (public.is_admin());
