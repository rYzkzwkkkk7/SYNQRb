-- If a business is missing a subscription row due to legacy/imported data,
-- treat it as FREE rather than failing every quota check.
create or replace function public.effective_plan(bid uuid)
returns text
language sql
stable
security definer
set search_path = public
as $function$
  select coalesce((
    select case
      when s.current_period_end is null or s.current_period_end > now() then s.plan
      else 'FREE'
    end
    from public.subscriptions s
    where s.business_id = bid
  ),'FREE')
$function$;
