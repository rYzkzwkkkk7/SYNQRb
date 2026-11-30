create unique index if not exists synqre_ledger_user_ref_unique
  on public.synqre_ledger(user_id, ref)
  where ref is not null;