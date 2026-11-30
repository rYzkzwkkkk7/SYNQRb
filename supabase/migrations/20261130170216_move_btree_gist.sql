-- Keep the relocatable GiST operator extension outside the exposed public schema.
do $$
begin
  if exists (
    select 1
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'btree_gist'
      and n.nspname <> 'extensions'
  ) then
    execute 'alter extension btree_gist set schema extensions';
  end if;
end;
$$;
