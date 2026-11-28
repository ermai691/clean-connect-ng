-- Lets a customer remove a pending quotation request and their own photos
-- if an upload fails after the request row was created.
-- Does not change existing prices, roles, or the private bucket from
-- 20261127010000_quotation_attachment_bucket.sql.

drop policy if exists "Customers delete own pending quotation requests" on public.quotation_requests;
create policy "Customers delete own pending quotation requests"
  on public.quotation_requests for delete to authenticated
  using (auth.uid() = customer_id and status = 'pending_review');

grant delete on public.quotation_requests to authenticated;

drop policy if exists "Customers delete own quote photos" on storage.objects;
create policy "Customers delete own quote photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'quotation-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
