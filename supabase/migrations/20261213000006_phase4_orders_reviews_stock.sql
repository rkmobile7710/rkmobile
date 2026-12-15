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
