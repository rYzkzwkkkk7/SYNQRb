-- Cache auth.uid() once per statement in RLS predicates instead of evaluating it per row.
do $$
declare
  p record;
  q text;
  chk text;
  roles_sql text;
  ddl text;
begin
  for p in
    select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and coalesce(qual, '') not like '%(select auth.uid())%'
      and coalesce(with_check, '') not like '%(select auth.uid())%'
      and (
        coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%'
      )
  loop
    q := case when p.qual is null then null
      else replace(p.qual, 'auth.uid()', '(select auth.uid())') end;
    chk := case when p.with_check is null then null
      else replace(p.with_check, 'auth.uid()', '(select auth.uid())') end;
    roles_sql := array_to_string(p.roles, ', ');

    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);

    ddl := format(
      'create policy %I on %I.%I as %s for %s to %s',
      p.policyname, p.schemaname, p.tablename, lower(p.permissive), p.cmd, roles_sql
    );
    if q is not null then
      ddl := ddl || format(' using (%s)', q);
    end if;
    if chk is not null then
      ddl := ddl || format(' with check (%s)', chk);
    end if;
    execute ddl;
  end loop;
end;
$$;
