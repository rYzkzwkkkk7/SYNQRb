-- These are internal plan helpers, not public RPC endpoints.
-- SECURITY DEFINER trigger functions can still call them as their owner.
revoke execute on function public.effective_plan(uuid) from public, anon, authenticated;
revoke execute on function public.plan_limit(uuid, text) from public, anon, authenticated;
