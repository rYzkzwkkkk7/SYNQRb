-- The existing chk_limit() triggers already enforce all three quota types
-- using plan_limit(), extra_promos, and the same per-business advisory lock.
-- Remove the redundant second layer added during hardening.
drop trigger if exists services_plan_quota_t on public.services;
drop trigger if exists employees_plan_quota_t on public.employees;
drop trigger if exists promotions_plan_quota_t on public.promotions;
drop function if exists public.guard_subscription_quota();
