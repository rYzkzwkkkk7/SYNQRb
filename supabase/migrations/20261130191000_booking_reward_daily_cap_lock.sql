create or replace function public.trg_booking_rewards()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_owner uuid;
  v_done_today integer;
  v_distinct_clients integer;
  v_ref public.referrals;
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    -- Serialize per-client reward checks so concurrent completions cannot
    -- exceed the daily booking reward cap.
    perform pg_advisory_xact_lock(hashtext(new.client_id::text));

    select owner_id into v_owner
    from public.businesses
    where id = new.business_id;

    if new.client_id <> v_owner then
      select count(*) into v_done_today
      from public.synqre_ledger
      where user_id = new.client_id
        and ref like 'booking_done:%'
        and created_at > now() - interval '1 day';

      if v_done_today < 3 then
        perform public.synqre_grant(new.client_id, 'booking_done', new.id::text);
      end if;

      if not exists (
        select 1 from public.bookings
        where client_id = new.client_id
          and status = 'done'
          and id <> new.id
      ) then
        select * into v_ref
        from public.referrals
        where invitee = new.client_id and rewarded = false
        for update;

        if found and (select role from public.profiles where id = new.client_id) = 'CLIENT' then
          perform public.synqre_grant(v_ref.inviter, 'referral_client', new.client_id::text);
          update public.referrals set rewarded = true where id = v_ref.id;
        end if;
      end if;

      -- Serialize business milestone checks too, so simultaneous completions
      -- cannot skip the first-10 reward threshold.
      perform pg_advisory_xact_lock(hashtext(new.business_id::text));
      select count(*), count(distinct client_id)
      into v_done_today, v_distinct_clients
      from public.bookings
      where business_id = new.business_id
        and status = 'done'
        and client_id <> v_owner;

      if v_done_today >= 10 and v_distinct_clients >= 3 then
        perform public.synqre_grant(v_owner, 'biz_first10', new.business_id::text);
      end if;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_booking_rewards_t on public.bookings;
create trigger trg_booking_rewards_t
after update of status on public.bookings
for each row execute function public.trg_booking_rewards();

revoke execute on function public.trg_booking_rewards() from public, anon, authenticated;
