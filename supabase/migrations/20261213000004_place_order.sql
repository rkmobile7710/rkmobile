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
