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
