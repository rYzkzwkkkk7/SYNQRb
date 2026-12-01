-- Trigger-only SECURITY DEFINER helpers must not be directly executable through the API.
revoke execute on function public.guard_business_group_staff() from public, anon, authenticated;
revoke execute on function public.guard_business_group_member() from public, anon, authenticated;
