-- =====================================================================
-- RK MOBILE: Storage buckets + policies
-- Buckets are PUBLIC for reading (images are served by URL on the storefront).
-- Writing is locked down by policies on storage.objects.
-- Size / type limits are enforced by Storage itself, not just the browser.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images',  'product-images',  true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('category-images', 'category-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('banners',         'banners',         true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('review-images',   'review-images',   true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Admin: full control of catalogue media.
create policy "admin manages catalogue images" on storage.objects
  for all to authenticated
  using      (bucket_id in ('product-images', 'category-images', 'banners') and public.is_admin())
  with check (bucket_id in ('product-images', 'category-images', 'banners') and public.is_admin());

-- Customers: upload review photos only into their own folder  <user-id>/<file>
create policy "customers upload own review images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'review-images' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "customers delete own review images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'review-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Admin: moderate (delete) any review image.
create policy "admin manages review images" on storage.objects
  for all to authenticated
  using      (bucket_id = 'review-images' and public.is_admin())
  with check (bucket_id = 'review-images' and public.is_admin());
