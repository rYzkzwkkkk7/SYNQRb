-- Public specialist profile links are derived from existing business-scoped SYNCORE membership.
-- No global account role or registration option is added.
create unique index if not exists syncore_one_active_specialist_per_employee_idx
  on public.syncore_members(business_id,employee_id)
  where role='specialist' and status='active' and employee_id is not null;

create index if not exists syncore_active_specialist_user_idx
  on public.syncore_members(user_id,business_id)
  where role='specialist' and status='active' and employee_id is not null;

create or replace function public.syncore_validate_member()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $syncore$
begin
  if new.role='specialist' and new.employee_id is null then
    raise exception 'Specialist access must be linked to an employee profile in this business' using errcode='23514';
  end if;
  if new.employee_id is not null and not exists (
    select 1 from public.employees e where e.id=new.employee_id and e.business_id=new.business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode='23514';
  end if;
  if new.role='specialist' and not exists (
    select 1 from public.employees e where e.id=new.employee_id and e.business_id=new.business_id and e.is_active
  ) then
    raise exception 'Specialist employee profile must be active' using errcode='23514';
  end if;
  return new;
end;
$syncore$;

create or replace function public.syncore_create_invite(
  p_business_id uuid,
  p_email text,
  p_role text,
  p_employee_id uuid default null,
  p_permissions text[] default null
)
returns table(invite_id uuid, invite_token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token uuid := gen_random_uuid();
  v_permissions text[];
  v_email text := lower(trim(coalesce(p_email,'')));
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null or not public.syncore_is_owner(p_business_id) then
    raise exception 'Only the business owner can create SYNCORE invitations' using errcode='42501';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode='22023';
  end if;
  if p_role not in ('manager','accountant','scheduler','specialist') then
    raise exception 'Unsupported SYNCORE role' using errcode='22023';
  end if;
  if p_role='specialist' and p_employee_id is null then
    raise exception 'Choose an employee profile to attach the specialist account to' using errcode='22023';
  end if;
  if p_employee_id is not null and not exists (
    select 1 from public.employees e where e.id=p_employee_id and e.business_id=p_business_id
  ) then
    raise exception 'Employee does not belong to this business' using errcode='22023';
  end if;
  if p_role='specialist' and not exists (
    select 1 from public.employees e where e.id=p_employee_id and e.business_id=p_business_id and e.is_active
  ) then
    raise exception 'Specialist employee profile must be active' using errcode='22023';
  end if;

  v_permissions := case p_role
    when 'manager' then array['business.view','team.view','team.manage','schedule.view','schedule.manage','finance.view','finance.manage','payroll.view','payroll.manage','tasks.view','tasks.manage','inventory.view','inventory.manage','analytics.view','settings.manage']
    when 'accountant' then array['business.view','finance.view','finance.manage','payroll.view','payroll.manage','analytics.view']
    when 'scheduler' then array['business.view','team.view','schedule.view','schedule.manage','tasks.view']
    else array['business.view','team.view','schedule.view','tasks.view']
  end;
  if p_permissions is not null then
    v_permissions := p_permissions;
  end if;

  delete from public.syncore_invites
  where business_id=p_business_id and email=v_email and accepted_at is null;

  insert into public.syncore_invites(business_id,email,role,employee_id,permissions,token_hash,created_by,expires_at)
  values(p_business_id,v_email,p_role,p_employee_id,v_permissions,md5(v_token::text),auth.uid(),v_expires)
  returning id into v_id;

  return query select v_id,v_token::text,v_expires;
end;
$$;

create or replace function public.get_public_specialist_profiles(
  p_user_id uuid default null,
  p_business_id uuid default null
)
returns table(
  syname text,
  display_name text,
  avatar_url text,
  bio text,
  business_id uuid,
  business_name text,
  business_slug text,
  business_city text,
  business_image_url text,
  employee_id uuid,
  employee_name text,
  employee_photo text,
  services jsonb
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    mp.syname,
    mp.display_name,
    mp.avatar_url,
    mp.bio,
    b.id,
    b.name,
    b.slug,
    b.city,
    b.image_url,
    e.id,
    e.name,
    e.photo,
    coalesce(sv.items,'[]'::jsonb)
  from public.syncore_members sm
  join public.member_profiles mp on mp.user_id=sm.user_id
  join public.businesses b on b.id=sm.business_id
  join public.employees e on e.id=sm.employee_id and e.business_id=b.id
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'id',s.id,
        'name',s.name,
        'price_rub',s.price_rub,
        'duration_min',s.duration_min
      ) order by s.name
    ) as items
    from public.employee_services es
    join public.services s on s.id=es.service_id and s.business_id=b.id and s.is_active
    where es.employee_id=e.id
  ) sv on true
  where (p_user_id is not null or p_business_id is not null)
    and (p_user_id is null or sm.user_id=p_user_id)
    and (p_business_id is null or sm.business_id=p_business_id)
    and sm.role='specialist'
    and sm.status='active'
    and sm.employee_id is not null
    and e.is_active
    and mp.syname is not null
    and length(trim(mp.syname))>0
    and mp.visibility='public'
    and (not mp.is_frozen or (mp.frozen_until is not null and mp.frozen_until<=now()))
    and b.status='approved'
  order by b.name,e.name,mp.display_name;
$function$;

revoke all on function public.syncore_create_invite(uuid,text,text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.syncore_create_invite(uuid,text,text,uuid,text[]) to authenticated;

-- Expose only the membership columns needed to assemble public specialist cards.
-- RLS limits anonymous reads to active specialist memberships.
revoke select on public.syncore_members from anon;
grant select (business_id,user_id,employee_id,role,status) on public.syncore_members to anon;
create policy syncore_members_public_specialist_read
  on public.syncore_members
  for select
  to anon
  using (role='specialist' and status='active' and employee_id is not null);

revoke all on function public.get_public_specialist_profiles(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_public_specialist_profiles(uuid,uuid) to anon,authenticated;
