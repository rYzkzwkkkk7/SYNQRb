-- Bound public page-view tracking so an exposed RPC cannot inflate analytics without limit.
-- The advisory lock serializes concurrent increments for the same business.
create index if not exists page_views_business_created_idx
  on public.page_views (business_id, created_at desc);

create or replace function public.track_view(p_slug text, p_src text)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_business uuid;
  v_minute timestamptz;
  v_count integer;
begin
  if length(coalesce(p_slug, '')) = 0 or length(p_slug) > 64 then
    return;
  end if;

  select id into v_business
  from public.businesses
  where slug = p_slug and status = 'approved';

  if v_business is null then
    return;
  end if;

  -- One business can record at most 120 public views in any clock minute.
  -- This is a conservative beta safeguard; production traffic limits can later
  -- be enforced at the Cloudflare edge using request IP and bot signals.
  perform pg_advisory_xact_lock(hashtext('synqr-page-view:' || v_business::text));
  v_minute := date_trunc('minute', statement_timestamp());

  select count(*)::integer into v_count
  from public.page_views
  where business_id = v_business
    and created_at >= v_minute
    and created_at < v_minute + interval '1 minute';

  if v_count >= 120 then
    return;
  end if;

  insert into public.page_views(business_id, source)
  values (v_business, case when p_src = 'qr' then 'qr' else 'link' end);
end;
$function$;

revoke all on function public.track_view(text, text) from public;
grant execute on function public.track_view(text, text) to anon, authenticated;
