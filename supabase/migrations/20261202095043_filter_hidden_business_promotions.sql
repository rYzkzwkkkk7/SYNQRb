create policy promotions_respect_visible_business on public.promotions
  as restrictive for select to authenticated
  using (exists (select 1 from public.businesses b where b.id=promotions.business_id));