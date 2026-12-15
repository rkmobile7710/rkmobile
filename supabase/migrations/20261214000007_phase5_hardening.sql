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
