create policy reviews_respect_personal_hides on public.reviews
  as restrictive for select to authenticated
  using (
    not exists (
      select 1 from public.user_hidden_entities h
      where h.owner_id=(select auth.uid())
        and (h.target_user_id=reviews.client_id or h.target_business_id=reviews.business_id)
    )
    and exists (select 1 from public.businesses b where b.id=reviews.business_id)
  );