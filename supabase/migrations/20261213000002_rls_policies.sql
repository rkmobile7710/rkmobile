-- =====================================================================
-- RK MOBILE: privileges + Row Level Security
-- Model: default deny. RLS is ON for every table; grants are the minimum needed.
-- Admin = profiles.role = 'admin' (checked in the DB by public.is_admin()).
-- =====================================================================

-- ---------- start from zero privileges ----------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

-- functions that RLS policies / the app must be able to call
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.slugify(text) to authenticated;   -- used by the categories slug trigger

-- ---------- enable RLS everywhere ----------
alter table public.profiles         enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.reviews          enable row level security;
alter table public.wishlists        enable row level security;
alter table public.banners          enable row level security;
alter table public.service_bookings enable row level security;
alter table public.shop_settings    enable row level security;

-- ---------- table grants (RLS then narrows these further) ----------
-- public storefront reads
grant select on public.categories, public.products, public.product_images,
                public.banners, public.shop_settings, public.reviews to anon, authenticated;
-- guests may submit a service enquiry
grant insert on public.service_bookings to anon, authenticated;
-- signed-in customers
grant select on public.profiles, public.orders, public.order_items, public.wishlists, public.service_bookings to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;      -- NOT role
grant insert, delete on public.wishlists to authenticated;
grant insert, delete on public.reviews to authenticated;
-- admin-only writes (still gated by is_admin() policies below)
grant insert, update, delete on public.categories, public.products, public.product_images, public.banners to authenticated;
grant update on public.shop_settings to authenticated;
grant update on public.orders to authenticated;
grant update, delete on public.service_bookings to authenticated;
grant update on public.reviews to authenticated;                           -- admin moderation

-- ---------- profiles ----------
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- categories ----------
create policy categories_select on public.categories
  for select to anon, authenticated using (is_visible or public.is_admin());
create policy categories_admin_insert on public.categories
  for insert to authenticated with check (public.is_admin());
create policy categories_admin_update on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy categories_admin_delete on public.categories
  for delete to authenticated using (public.is_admin());

-- ---------- products ----------
create policy products_select on public.products
  for select to anon, authenticated using (is_published or public.is_admin());
create policy products_admin_insert on public.products
  for insert to authenticated with check (public.is_admin());
create policy products_admin_update on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy products_admin_delete on public.products
  for delete to authenticated using (public.is_admin());

-- ---------- product_images ----------
create policy product_images_select on public.product_images
  for select to anon, authenticated using (
    public.is_admin()
    or exists (select 1 from public.products p where p.id = product_id and p.is_published)
  );
create policy product_images_admin_insert on public.product_images
  for insert to authenticated with check (public.is_admin());
create policy product_images_admin_update on public.product_images
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy product_images_admin_delete on public.product_images
  for delete to authenticated using (public.is_admin());

-- ---------- banners ----------
create policy banners_select on public.banners
  for select to anon, authenticated using (is_active or public.is_admin());
create policy banners_admin_insert on public.banners
  for insert to authenticated with check (public.is_admin());
create policy banners_admin_update on public.banners
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy banners_admin_delete on public.banners
  for delete to authenticated using (public.is_admin());

-- ---------- shop_settings (public read, admin update; row is seeded, never inserted/deleted) ----------
create policy shop_settings_select on public.shop_settings
  for select to anon, authenticated using (true);
create policy shop_settings_admin_update on public.shop_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- orders (created ONLY through public.place_order(); no INSERT policy) ----------
create policy orders_select_own_or_admin on public.orders
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy orders_admin_update on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy order_items_select_own_or_admin on public.order_items
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );

-- ---------- reviews ----------
create policy reviews_select on public.reviews
  for select to anon, authenticated using (
    status = 'approved' or user_id = auth.uid() or public.is_admin()
  );
create policy reviews_insert_own on public.reviews
  for insert to authenticated with check (user_id = auth.uid());
create policy reviews_delete_own_or_admin on public.reviews
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create policy reviews_admin_update on public.reviews
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- wishlists (strictly private) ----------
create policy wishlists_select_own on public.wishlists
  for select to authenticated using (user_id = auth.uid());
create policy wishlists_insert_own on public.wishlists
  for insert to authenticated with check (user_id = auth.uid());
create policy wishlists_delete_own on public.wishlists
  for delete to authenticated using (user_id = auth.uid());

-- ---------- service_bookings ----------
create policy service_bookings_insert on public.service_bookings
  for insert to anon, authenticated with check (
    status = 'new' and (user_id is null or user_id = auth.uid())
  );
create policy service_bookings_select_own_or_admin on public.service_bookings
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy service_bookings_admin_update on public.service_bookings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy service_bookings_admin_delete on public.service_bookings
  for delete to authenticated using (public.is_admin());
