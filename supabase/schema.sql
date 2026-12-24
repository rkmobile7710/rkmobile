-- >>>>>>>>>> 20261213000001_core_schema.sql <<<<<<<<<<
-- =====================================================================
-- RK MOBILE: core schema (tables, constraints, indexes, triggers)
-- Run order: 0001 core -> 0002 rls -> 0003 storage -> 0004 orders rpc -> 0005 seed
-- =====================================================================

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.slugify(t text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g'))
$$;

-- ---------- 1. profiles (one row per auth user; holds the role) ----------
create type public.user_role as enum ('customer', 'admin');

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text check (full_name is null or char_length(full_name) between 1 and 100),
  phone      text check (phone is null or phone ~ '^[6-9][0-9]{9}$'),
  role       public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Every new auth user gets a profile. Role is ALWAYS 'customer' here:
-- it is never read from client-supplied signup metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 100), ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Single source of truth for "is the caller an admin?" (used by every RLS policy).
-- SECURITY DEFINER so it can read profiles without recursing into profiles RLS.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Belt and braces: API callers can never change a role unless they are admin.
-- (Column grants in 0002 already block it; this trigger is a second wall.)
-- Runs as INVOKER on purpose, so current_user is the API role.
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    raise exception 'Not allowed to change role' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------- 2. categories ----------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(trim(name)) between 2 and 80),
  slug       text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  icon       text not null default 'Package',
  image_path text,
  is_visible boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index categories_slug_key on public.categories (slug);
create unique index categories_name_key on public.categories (lower(trim(name)));
create index categories_sort_idx on public.categories (sort_order, name);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create or replace function public.set_slug_from_name()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := public.slugify(new.name);
  end if;
  if new.slug = '' then
    new.slug := 'item-' || substr(gen_random_uuid()::text, 1, 8);
  end if;
  return new;
end $$;
create trigger categories_slug before insert on public.categories
  for each row execute function public.set_slug_from_name();

-- ---------- 3. products ----------
create table public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories (id) on delete restrict,
  name         text not null check (char_length(trim(name)) between 3 and 200),
  sku          text not null check (char_length(trim(sku)) between 1 and 60),
  brand        text check (brand is null or char_length(brand) <= 80),
  description  text check (description is null or char_length(description) <= 5000),
  price        numeric(10, 2) not null check (price > 0),
  mrp          numeric(10, 2) not null check (mrp > 0),
  stock        integer not null default 0 check (stock >= 0),
  specs        jsonb not null default '{}'::jsonb check (jsonb_typeof(specs) = 'object'),
  is_featured  boolean not null default false,
  is_published boolean not null default true,
  -- maintained by triggers, never by the client:
  rating_avg   numeric(3, 2) not null default 0,
  review_count integer not null default 0,
  sold_count   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint products_mrp_gte_price check (mrp >= price)
);
create unique index products_sku_key on public.products (lower(trim(sku)));
create index products_category_idx on public.products (category_id);
create index products_published_created_idx on public.products (is_published, created_at desc);
create index products_featured_idx on public.products (created_at desc) where is_featured and is_published;
create index products_sold_idx on public.products (sold_count desc) where is_published;
create index products_stock_idx on public.products (stock);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ---------- 4. product_images ----------
create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 3 and 300),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  unique (storage_path)
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------- 5. orders ----------
create or replace function public.generate_order_number()
returns text language plpgsql as $$
declare
  n text;
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  loop
    n := 'RK-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-';
    for i in 1..4 loop
      n := n || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.orders where order_number = n);
  end loop;
  return n;
end $$;

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     text not null unique default public.generate_order_number(),
  user_id          uuid references auth.users (id) on delete set null,   -- null = guest order
  customer_name    text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone   text not null check (customer_phone ~ '^[6-9][0-9]{9}$'),
  delivery_address text check (delivery_address is null or char_length(delivery_address) <= 500),
  city             text check (city is null or char_length(city) <= 80),
  pincode          text check (pincode is null or pincode ~ '^[0-9]{6}$'),
  payment_method   text not null check (payment_method in ('cod', 'shop_pickup', 'whatsapp', 'online')),
  payment_status   text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  payment_reference text,                                   -- reserved for a future payment gateway
  status           text not null default 'pending'
                   check (status in ('pending', 'confirmed', 'processing', 'ready_for_pickup', 'shipped', 'delivered', 'cancelled')),
  subtotal         numeric(12, 2) not null default 0 check (subtotal >= 0),      -- sum of MRP * qty
  discount_total   numeric(12, 2) not null default 0 check (discount_total >= 0),
  total            numeric(12, 2) not null default 0 check (total >= 0),         -- amount payable
  notes            text check (notes is null or char_length(notes) <= 500),
  stock_deducted   boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------- 6. order_items (price snapshot at order time) ----------
create table public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  product_id   uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price   numeric(10, 2) not null check (unit_price >= 0),
  unit_mrp     numeric(10, 2) not null check (unit_mrp >= 0),
  quantity     integer not null check (quantity between 1 and 100),
  line_total   numeric(12, 2) generated always as (unit_price * quantity) stored,
  created_at   timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- Inventory workflow (atomic, no overselling):
--  * pending -> confirmed/processing/ready/shipped/delivered : stock is deducted once
--    with `UPDATE ... WHERE stock >= qty`; if any line lacks stock the whole status
--    change is rolled back with a clear error.
--  * -> cancelled after a deduction : stock is put back.
create or replace function public.orders_apply_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status in ('confirmed', 'processing', 'ready_for_pickup', 'shipped', 'delivered')
     and not old.stock_deducted then
    for it in
      select product_id, product_name, quantity from public.order_items
      where order_id = new.id and product_id is not null order by product_id
    loop
      update public.products
         set stock = stock - it.quantity, sold_count = sold_count + it.quantity
       where id = it.product_id and stock >= it.quantity;
      if not found then
        raise exception 'Insufficient stock for "%"', it.product_name using errcode = 'P0001';
      end if;
    end loop;
    new.stock_deducted := true;

  elsif new.status = 'cancelled' and old.stock_deducted then
    for it in
      select product_id, quantity from public.order_items
      where order_id = new.id and product_id is not null order by product_id
    loop
      update public.products
         set stock = stock + it.quantity, sold_count = greatest(sold_count - it.quantity, 0)
       where id = it.product_id;
    end loop;
    new.stock_deducted := false;
  end if;
  return new;
end $$;
create trigger orders_stock before update of status on public.orders
  for each row execute function public.orders_apply_stock();

-- ---------- 7. reviews ----------
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products (id) on delete cascade,
  user_id       uuid references auth.users (id) on delete set null,
  order_id      uuid references public.orders (id) on delete set null,
  customer_name text not null default 'Customer' check (char_length(customer_name) between 1 and 100),
  rating        smallint not null check (rating between 1 and 5),
  comment       text check (comment is null or char_length(comment) <= 2000),
  image_paths   text[] not null default '{}' check (cardinality(image_paths) <= 3),
  is_verified   boolean not null default false,
  status        text not null default 'approved' check (status in ('approved', 'hidden')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index reviews_product_status_idx on public.reviews (product_id, status, created_at desc);
create index reviews_status_created_idx on public.reviews (status, created_at desc);
create unique index reviews_one_per_user_product on public.reviews (product_id, user_id) where user_id is not null;
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

-- Server decides name / verified flag / status. Client values are ignored.
create or replace function public.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare ord uuid; nm text;
begin
  if new.user_id is not null then
    select nullif(trim(full_name), '') into nm from public.profiles where id = new.user_id;
    new.customer_name := coalesce(nm, 'Customer');

    select o.id into ord
      from public.orders o join public.order_items oi on oi.order_id = o.id
     where o.user_id = new.user_id and oi.product_id = new.product_id and o.status = 'delivered'
     order by o.created_at desc limit 1;
    new.is_verified := ord is not null;
    new.order_id := ord;
  else
    new.is_verified := false;
    new.order_id := null;
  end if;
  new.status := 'approved';   -- new reviews always start approved; only admins can hide later
  return new;
end $$;
create trigger reviews_before_insert before insert on public.reviews
  for each row execute function public.reviews_before_insert();

create or replace function public.refresh_product_rating(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.products p set
    rating_avg   = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.product_id = p_id and r.status = 'approved'), 0),
    review_count = (select count(*) from public.reviews r where r.product_id = p_id and r.status = 'approved')
  where p.id = p_id
$$;

create or replace function public.reviews_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then perform public.refresh_product_rating(new.product_id); end if;
  if tg_op = 'DELETE' then perform public.refresh_product_rating(old.product_id); end if;
  return null;
end $$;
create trigger reviews_after_change after insert or update of rating, status or delete on public.reviews
  for each row execute function public.reviews_after_change();

-- ---------- 8. wishlists ----------
create table public.wishlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index wishlists_user_idx on public.wishlists (user_id);

-- ---------- 9. banners ----------
create table public.banners (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(trim(title)) between 3 and 120),
  subtitle   text check (subtitle is null or char_length(subtitle) <= 250),
  cta_text   text not null default 'Shop Now' check (char_length(trim(cta_text)) between 1 and 40),
  link_url   text not null default '/products' check (link_url ~ '^(/|https://)'),
  image_path text,
  is_active  boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index banners_active_sort_idx on public.banners (is_active, sort_order, created_at desc);
create trigger banners_updated_at before update on public.banners
  for each row execute function public.set_updated_at();

-- ---------- 10. service_bookings (separate from product orders) ----------
create table public.service_bookings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users (id) on delete set null,
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (customer_phone ~ '^[6-9][0-9]{9}$'),
  service_key   text not null check (service_key in ('repair', 'lamination', 'accessories', 'wedding-cards', 'photo', 'forms')),
  service_title text not null check (char_length(service_title) between 2 and 120),
  device_model  text check (device_model is null or char_length(device_model) <= 100),
  details       text check (details is null or char_length(details) <= 1000),
  status        text not null default 'new' check (status in ('new', 'contacted', 'in_progress', 'completed', 'cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index service_bookings_status_idx on public.service_bookings (status, created_at desc);
create index service_bookings_user_idx on public.service_bookings (user_id);
create trigger service_bookings_updated_at before update on public.service_bookings
  for each row execute function public.set_updated_at();

-- ---------- 11. shop_settings (exactly one row, id = 1) ----------
create table public.shop_settings (
  id              smallint primary key default 1 check (id = 1),
  shop_name       text not null default 'RK MOBILE' check (char_length(trim(shop_name)) between 2 and 80),
  owner_name      text not null default 'Rahul Kumar Gupta' check (char_length(trim(owner_name)) between 2 and 80),
  phone           text check (phone is null or phone ~ '^[6-9][0-9]{9}$'),
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{11,15}$'),
  address         text not null default 'Revtipur Dumderwa, Ghazipur, Uttar Pradesh, India' check (char_length(trim(address)) between 5 and 300),
  opening_hours   text not null default '9:00 AM – 8:00 PM (Daily)' check (char_length(trim(opening_hours)) between 1 and 100),
  maps_url        text check (maps_url is null or maps_url ~ '^https://'),
  facebook_url    text check (facebook_url is null or facebook_url ~ '^https://'),
  instagram_url   text check (instagram_url is null or instagram_url ~ '^https://'),
  youtube_url     text check (youtube_url is null or youtube_url ~ '^https://'),
  cod_enabled     boolean not null default true,
  updated_at      timestamptz not null default now()
);
create trigger shop_settings_updated_at before update on public.shop_settings
  for each row execute function public.set_updated_at();

-- >>>>>>>>>> 20261213000002_rls_policies.sql <<<<<<<<<<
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

-- >>>>>>>>>> 20261213000003_storage.sql <<<<<<<<<<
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

-- >>>>>>>>>> 20261213000004_place_order.sql <<<<<<<<<<
-- =====================================================================
-- RK MOBILE: secure order creation
-- Customers/guests cannot INSERT into orders directly (no policy), so they cannot
-- fake prices. They call this function; prices and stock are read from the DB.
-- Stock is NOT deducted here: it is deducted atomically when the admin confirms
-- the order (see orders_apply_stock trigger). Here we only refuse items that are
-- out of stock right now.
-- =====================================================================
create or replace function public.place_order(
  p_items          jsonb,
  p_name           text,
  p_phone          text,
  p_payment_method text,
  p_address        text default null,
  p_city           text default null,
  p_pincode        text default null,
  p_notes          text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record;
  prod record;
  v_order uuid;
  v_number text;
  v_subtotal numeric := 0;
  v_total numeric := 0;
  v_cod boolean;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Your cart is empty or invalid';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 100 then
    raise exception 'Enter a valid name';
  end if;
  if p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid 10-digit mobile number';
  end if;
  if p_payment_method not in ('cod', 'shop_pickup', 'whatsapp') then
    raise exception 'This payment method is not available';
  end if;
  if p_payment_method = 'cod' then
    select cod_enabled into v_cod from public.shop_settings where id = 1;
    if not coalesce(v_cod, false) then
      raise exception 'Cash on delivery is currently unavailable';
    end if;
  end if;
  if p_payment_method <> 'shop_pickup' then
    if char_length(trim(coalesce(p_address, ''))) < 5 or char_length(trim(coalesce(p_city, ''))) < 2
       or p_pincode is null or p_pincode !~ '^[0-9]{6}$' then
      raise exception 'Enter a complete delivery address, city and 6-digit PIN code';
    end if;
  end if;

  insert into public.orders (user_id, customer_name, customer_phone, delivery_address, city, pincode, payment_method, notes)
  values (auth.uid(), trim(p_name), p_phone,
          case when p_payment_method = 'shop_pickup' then null else trim(p_address) end,
          case when p_payment_method = 'shop_pickup' then null else trim(p_city) end,
          case when p_payment_method = 'shop_pickup' then null else p_pincode end,
          p_payment_method, nullif(left(trim(coalesce(p_notes, '')), 500), ''))
  returning id, order_number into v_order, v_number;

  for r in
    select (e ->> 'product_id')::uuid as pid, sum((e ->> 'quantity')::int) as qty
      from jsonb_array_elements(p_items) e group by 1 order by 1
  loop
    if r.qty < 1 or r.qty > 100 then raise exception 'Invalid quantity'; end if;
    select id, name, price, mrp, stock into prod from public.products where id = r.pid and is_published;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if prod.stock < r.qty then
      raise exception 'Only % unit(s) of "%" left in stock', prod.stock, prod.name;
    end if;
    insert into public.order_items (order_id, product_id, product_name, unit_price, unit_mrp, quantity)
    values (v_order, prod.id, prod.name, prod.price, prod.mrp, r.qty);
    v_subtotal := v_subtotal + prod.mrp * r.qty;
    v_total := v_total + prod.price * r.qty;
  end loop;

  update public.orders set subtotal = v_subtotal, discount_total = v_subtotal - v_total, total = v_total where id = v_order;
  return jsonb_build_object('order_id', v_order, 'order_number', v_number, 'total', v_total);
end $$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text, text) to anon, authenticated;

-- >>>>>>>>>> 20261213000005_seed.sql <<<<<<<<<<
-- =====================================================================
-- RK MOBILE: required starting data (configuration, NOT demo products)
-- =====================================================================
insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

insert into public.categories (name, slug, icon, sort_order) values
  ('Smartphones',          'smartphones',          'Smartphone', 1),
  ('Keypad Phones',        'keypad-phones',        'Phone',      2),
  ('Earbuds & Neckbands',  'earbuds-neckbands',    'Headphones', 3),
  ('Chargers & Adapters',  'chargers-adapters',    'Plug',       4),
  ('Data Cables',          'data-cables',          'Cable',      5),
  ('Mobile Back Covers',   'mobile-back-covers',   'Shield',     6),
  ('Tempered Glass',       'tempered-glass',       'Layers',     7),
  ('Mobile Skins',         'mobile-skins',         'Smartphone', 8),
  ('Other Accessories',    'other-accessories',    'Package',    9)
on conflict (slug) do nothing;

-- >>>>>>>>>> 20261213000006_phase4_orders_reviews_stock.sql <<<<<<<<<<
-- =====================================================================
-- RK MOBILE: Phase 4 (additive only: no table is dropped, no data is lost)
--  1. orders.state                      -> checkout asks for State
--  2. place_order(... p_state ...)      -> same rules as before, plus State; returns more fields
--  3. review_summary(product)           -> exact average + 1..5 star distribution (approved reviews only)
--  4. admin_adjust_stock(product,delta) -> atomic "+/- N" stock change (no lost updates vs. order confirmation)
-- Run after 0001..0005.
-- =====================================================================

-- ---------- 1. State on orders ----------
alter table public.orders
  add column if not exists state text check (state is null or char_length(state) between 2 and 80);

-- ---------- 2. place_order with State ----------
-- The 8-argument version is replaced (a second overload would make RPC calls ambiguous).
drop function if exists public.place_order(jsonb, text, text, text, text, text, text, text);

create or replace function public.place_order(
  p_items          jsonb,
  p_name           text,
  p_phone          text,
  p_payment_method text,
  p_address        text default null,
  p_city           text default null,
  p_pincode        text default null,
  p_notes          text default null,
  p_state          text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record;
  prod record;
  v_order uuid;
  v_number text;
  v_subtotal numeric := 0;
  v_total numeric := 0;
  v_cod boolean;
  v_pickup boolean := (p_payment_method = 'shop_pickup');
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Your cart is empty or invalid';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 100 then
    raise exception 'Enter a valid name';
  end if;
  if p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid 10-digit mobile number';
  end if;
  -- 'online' is reserved for the future payment gateway and is refused until it is wired in.
  if p_payment_method is null or p_payment_method not in ('cod', 'shop_pickup', 'whatsapp') then
    raise exception 'This payment method is not available';
  end if;
  if p_payment_method = 'cod' then
    select cod_enabled into v_cod from public.shop_settings where id = 1;
    if not coalesce(v_cod, false) then
      raise exception 'Cash on delivery is currently unavailable';
    end if;
  end if;
  if not v_pickup then
    if char_length(trim(coalesce(p_address, ''))) < 5 or char_length(trim(coalesce(p_city, ''))) < 2
       or char_length(trim(coalesce(p_state, ''))) < 2
       or p_pincode is null or p_pincode !~ '^[0-9]{6}$' then
      raise exception 'Enter a complete delivery address, city, state and 6-digit PIN code';
    end if;
  end if;

  insert into public.orders (user_id, customer_name, customer_phone, delivery_address, city, state, pincode, payment_method, notes)
  values (auth.uid(), trim(p_name), p_phone,
          case when v_pickup then null else left(trim(p_address), 500) end,
          case when v_pickup then null else left(trim(p_city), 80) end,
          case when v_pickup then null else left(trim(p_state), 80) end,
          case when v_pickup then null else p_pincode end,
          p_payment_method, nullif(left(trim(coalesce(p_notes, '')), 500), ''))
  returning id, order_number into v_order, v_number;

  for r in
    select (e ->> 'product_id')::uuid as pid, sum((e ->> 'quantity')::int) as qty
      from jsonb_array_elements(p_items) e group by 1 order by 1
  loop
    if r.qty < 1 or r.qty > 100 then raise exception 'Invalid quantity'; end if;
    select id, name, price, mrp, stock into prod from public.products where id = r.pid and is_published;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if prod.stock < r.qty then
      raise exception 'Only % unit(s) of "%" left in stock', prod.stock, prod.name;
    end if;
    insert into public.order_items (order_id, product_id, product_name, unit_price, unit_mrp, quantity)
    values (v_order, prod.id, prod.name, prod.price, prod.mrp, r.qty);
    v_subtotal := v_subtotal + prod.mrp * r.qty;
    v_total := v_total + prod.price * r.qty;
  end loop;

  update public.orders set subtotal = v_subtotal, discount_total = v_subtotal - v_total, total = v_total where id = v_order;
  return jsonb_build_object('order_id', v_order, 'order_number', v_number, 'total', v_total,
                            'subtotal', v_subtotal, 'discount', v_subtotal - v_total, 'payment_method', p_payment_method);
end $$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- 3. Review summary (exact, not limited to the first page of reviews) ----------
-- SECURITY DEFINER on purpose: only counts APPROVED reviews, never exposes any row.
create or replace function public.review_summary(p_product uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', count(*),
    'average', coalesce(round(avg(rating)::numeric, 2), 0),
    'distribution', jsonb_build_object(
      '1', count(*) filter (where rating = 1), '2', count(*) filter (where rating = 2),
      '3', count(*) filter (where rating = 3), '4', count(*) filter (where rating = 4),
      '5', count(*) filter (where rating = 5)))
  from public.reviews where product_id = p_product and status = 'approved'
$$;
revoke all on function public.review_summary(uuid) from public;
grant execute on function public.review_summary(uuid) to anon, authenticated;

-- ---------- 4. Atomic stock adjustment for admins ----------
create or replace function public.admin_adjust_stock(p_product uuid, p_delta integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if not public.is_admin() then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'Enter a quantity between 1 and 100000';
  end if;
  if not exists (select 1 from public.products where id = p_product) then
    raise exception 'Product not found' using errcode = 'P0001';
  end if;
  -- single statement: the row lock + WHERE guard make this safe against a concurrent order confirmation
  update public.products set stock = stock + p_delta
   where id = p_product and stock + p_delta >= 0
   returning stock into v;
  if not found then
    raise exception 'Stock cannot go below zero' using errcode = 'P0001';
  end if;
  return v;
end $$;
revoke all on function public.admin_adjust_stock(uuid, integer) from public;
grant execute on function public.admin_adjust_stock(uuid, integer) to authenticated;

-- >>>>>>>>>> 20261214000007_phase5_hardening.sql <<<<<<<<<<
-- =====================================================================
-- RK MOBILE: Phase 5 (final) hardening + performance. Additive; safe on a project that already ran 0001..0006.
--  Security : spam throttles for orders/bookings, public reviewer name = first name + last initial,
--             review photo paths must live in the author's own folder, per-user review photo quota,
--             banner links can no longer be protocol-relative ("//evil.com").
--  Speed    : products.discount_pct (sortable offers), category_counts() (no need to download all products).
-- =====================================================================

-- ---------- 1. Banner link: only "/path" or "https://..." (no "//host", no backslashes, no spaces) ----------
alter table public.banners drop constraint if exists banners_link_url_check;
alter table public.banners add constraint banners_link_url_check
  check (link_url ~ '^(/([^/\\ ][^ ]*)?|https://[^ /][^ ]*)$');

-- ---------- 2. Privacy: reviews show "Ravi K.", not the full name ----------
create or replace function public.display_name(p_full text)
returns text language sql immutable as $$
  with w as (select regexp_split_to_array(trim(regexp_replace(coalesce(p_full, ''), '\s+', ' ', 'g')), ' ') as a)
  select case
    when a is null or a = array['']::text[] then 'Customer'
    when array_length(a, 1) = 1 then left(a[1], 40)
    else left(a[1], 40) || ' ' || upper(left(a[array_length(a, 1)], 1)) || '.'
  end from w
$$;

create or replace function public.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare ord uuid; nm text;
begin
  if new.user_id is not null then
    select nullif(trim(full_name), '') into nm from public.profiles where id = new.user_id;
    new.customer_name := public.display_name(nm);

    select o.id into ord
      from public.orders o join public.order_items oi on oi.order_id = o.id
     where o.user_id = new.user_id and oi.product_id = new.product_id and o.status = 'delivered'
     order by o.created_at desc limit 1;
    new.is_verified := ord is not null;
    new.order_id := ord;
  else
    new.is_verified := false;
    new.order_id := null;
  end if;
  -- photos must be files this user uploaded into their own folder: <user-id>/<uuid>.(jpg|png|webp)
  if exists (
    select 1 from unnest(coalesce(new.image_paths, '{}'::text[])) p
     where new.user_id is null or p !~ ('^' || new.user_id::text || '/[0-9a-fA-F-]{36}\.(jpg|png|webp)$')
  ) then
    raise exception 'Invalid review photo' using errcode = '23514';
  end if;
  new.status := 'approved';
  return new;
end $$;

-- ---------- 3. Review photo quota: at most 30 files per customer in review-images ----------
create or replace function public.review_image_count(p_user uuid)
returns bigint language sql stable security definer set search_path = public, storage as $$
  select count(*) from storage.objects where bucket_id = 'review-images' and (storage.foldername(name))[1] = p_user::text
$$;
revoke all on function public.review_image_count(uuid) from public;
grant execute on function public.review_image_count(uuid) to authenticated;

drop policy if exists "customers upload own review images" on storage.objects;
create policy "customers upload own review images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'review-images'
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.review_image_count(auth.uid()) < 30);

-- ---------- 4. Abuse throttles (anyone can call place_order / book a service without logging in) ----------
create or replace function public.throttle_orders()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.orders where customer_phone = new.customer_phone and created_at > now() - interval '1 hour') >= 5
     or (new.user_id is not null and (select count(*) from public.orders where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10) then
    raise exception 'Too many orders in the last hour. Please call the shop to place more orders.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists orders_throttle on public.orders;
create trigger orders_throttle before insert on public.orders for each row execute function public.throttle_orders();

create or replace function public.throttle_bookings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.service_bookings where customer_phone = new.customer_phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many booking requests in the last hour. Please call the shop.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists service_bookings_throttle on public.service_bookings;
create trigger service_bookings_throttle before insert on public.service_bookings for each row execute function public.throttle_bookings();

-- ---------- 5. Speed ----------
alter table public.products add column if not exists discount_pct integer
  generated always as (case when mrp > price then round((mrp - price) / mrp * 100)::int else 0 end) stored;
create index if not exists products_discount_idx on public.products (discount_pct desc) where is_published and discount_pct > 0;
create index if not exists products_price_idx on public.products (price) where is_published;

-- product count per visible category without downloading the catalogue (SECURITY INVOKER: RLS still applies)
create or replace function public.category_counts()
returns table (category_id uuid, n bigint) language sql stable as $$
  select category_id, count(*) from public.products where is_published group by category_id
$$;
revoke all on function public.category_counts() from public;
grant execute on function public.category_counts() to anon, authenticated;

-- hygiene: helper/trigger functions are not part of the public API
revoke all on function public.display_name(text) from public;
revoke all on function public.throttle_orders() from public;
revoke all on function public.throttle_bookings() from public;

-- >>>>>>>>>> 20261215000008_function_search_path.sql <<<<<<<<<<
-- Phase 5 (final): pin the search_path of the helper functions so they can never resolve names
-- from another schema (clears the "function_search_path_mutable" security advisor warnings).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('set_updated_at','guard_profile_update','set_slug_from_name','generate_order_number','slugify','display_name','category_counts')
  loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
  end loop;
end $$;


-- Wedding card samples. card_no is given by the database and never reused.
create table public.card_samples (
  id         uuid primary key default gen_random_uuid(),
  card_no    bigint generated always as identity unique,
  image_path text not null,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.card_samples enable row level security;
revoke all on public.card_samples from anon, authenticated;
grant select on public.card_samples to anon, authenticated;
grant insert, update, delete on public.card_samples to authenticated;

create policy card_samples_select on public.card_samples
  for select to anon, authenticated using (is_visible or public.is_admin());
create policy card_samples_admin on public.card_samples
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-samples', 'card-samples', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "admin manages card samples" on storage.objects
  for all to authenticated
  using      (bucket_id = 'card-samples' and public.is_admin())
  with check (bucket_id = 'card-samples' and public.is_admin());

-- Shop bills. bill_no comes from the database. Admin only; saved bills cannot be changed.
create table public.bills (
  id         uuid primary key default gen_random_uuid(),
  bill_no    bigint generated always as identity unique,
  order_id   uuid unique references public.orders(id) on delete set null,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.bills enable row level security;
revoke all on public.bills from anon, authenticated;
grant select, insert on public.bills to authenticated;
create policy bills_admin_select on public.bills for select to authenticated using (public.is_admin());
create policy bills_admin_insert on public.bills for insert to authenticated with check (public.is_admin());

-- Cash on Delivery is removed: place_order() refuses 'cod' while cod_enabled is false,
-- and the constraint keeps it false. Old orders stay as they are.
update public.shop_settings set cod_enabled = false;
alter table public.shop_settings alter column cod_enabled set default false;
alter table public.shop_settings add constraint shop_settings_no_cod check (not cod_enabled);

-- Card samples may also be PDF files (up to 10 MB).
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
where id = 'card-samples';

-- Purchases: every new lot of stock keeps its own cost and selling price. Admin only.
create table public.stock_batches (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  qty         integer not null check (qty > 0),
  cost_price  numeric(10,2) not null check (cost_price >= 0),
  sell_price  numeric(10,2) not null check (sell_price > 0),
  added_stock boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.stock_batches enable row level security;
revoke all on public.stock_batches from anon, authenticated;
grant select on public.stock_batches to authenticated;
create policy stock_batches_admin on public.stock_batches for select to authenticated using (public.is_admin());

create function public.admin_add_batch(p_product uuid, p_qty int, p_cost numeric, p_sell numeric, p_add boolean, p_update_price boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  insert into public.stock_batches (product_id, qty, cost_price, sell_price, added_stock)
    values (p_product, p_qty, p_cost, p_sell, p_add);
  update public.products set
    stock = stock + case when p_add then p_qty else 0 end,
    price = case when p_update_price then p_sell else price end,
    mrp   = case when p_update_price then greatest(mrp, p_sell) else mrp end
  where id = p_product;
end $$;

-- Undo a wrong entry, including the stock it added.
create function public.admin_delete_batch(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.stock_batches;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.stock_batches where id = p_id returning * into b;
  if b.added_stock then
    update public.products set stock = stock - b.qty where id = b.product_id and stock >= b.qty;
    if not found then raise exception 'Some of this stock is already sold, so the entry cannot be deleted'; end if;
  end if;
end $$;
revoke all on function public.admin_add_batch(uuid,int,numeric,numeric,boolean,boolean), public.admin_delete_batch(uuid) from public, anon;
grant execute on function public.admin_add_batch(uuid,int,numeric,numeric,boolean,boolean), public.admin_delete_batch(uuid) to authenticated;
