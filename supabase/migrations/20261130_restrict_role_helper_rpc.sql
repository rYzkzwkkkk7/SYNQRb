-- These helper functions are used internally by authenticated RLS policies and SECURITY DEFINER functions.
-- Anonymous users do not need direct RPC access to role/admin state.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_owner() from public, anon;
revoke execute on function public.my_role() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.my_role() to authenticated;
