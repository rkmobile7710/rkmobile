-- Cash on Delivery is removed: place_order() refuses 'cod' while cod_enabled is false,
-- and the constraint keeps it false. Old orders stay as they are.
update public.shop_settings set cod_enabled = false;
alter table public.shop_settings alter column cod_enabled set default false;
alter table public.shop_settings add constraint shop_settings_no_cod check (not cod_enabled);

-- Card samples may also be PDF files (up to 10 MB).
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
where id = 'card-samples';
