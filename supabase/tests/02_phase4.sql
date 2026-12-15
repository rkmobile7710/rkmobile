-- LOCAL TEST (Phase 4): State on orders, place_order v2, review_summary, admin_adjust_stock, bookings, review photos.
-- Runs after 01_rls_and_crud.sql in the same database (re-uses the th.* helpers). Any failure aborts the run.

-- ===================== setup =====================
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@rk.test', '{"full_name":"Dev One"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@rk.test', '{"full_name":"Dev Two"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'd3@rk.test', '{"full_name":"Dev Three"}');

insert into public.products (category_id, name, sku, price, mrp, stock)
  select id, 'P4 Charger 20W', 'P4-001', 90, 120, 5 from public.categories where slug = 'chargers-adapters';
insert into public.products (category_id, name, sku, price, mrp, stock)
  select id, 'P4 Cable', 'P4-002', 50, 50, 1 from public.categories where slug = 'data-cables';

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1';
        D1 uuid := '00000000-0000-0000-0000-0000000000d1'; D2 uuid := '00000000-0000-0000-0000-0000000000d2';
        pc uuid; pb uuid; r jsonb; o uuid;
begin
  raise notice '--- place_order v2 (State)';
  select id into pc from public.products where sku = 'P4-001';
  select id into pb from public.products where sku = 'P4-002';

  perform th.eq((select count(*)::text from pg_proc where proname = 'place_order' and pronamespace = 'public'::regnamespace), '1', 'old 8-argument place_order overload is gone (no ambiguous RPC)');

  perform th.become(null, 'anon');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 2)),
        '  Ravi  Kumar ', '9811111111', 'cod', '12 Main Road', 'Ghazipur', '233001', 'Call before delivery', 'Uttar Pradesh');
  perform th.eq(r ->> 'subtotal', '240.00', 'subtotal = MRP x qty');
  perform th.eq(r ->> 'discount', '60.00', 'discount = MRP total - selling total');
  perform th.eq(r ->> 'total', '180.00', 'final total = selling price x qty');
  perform th.eq(r ->> 'payment_method', 'cod', 'response echoes payment method');
  o := (r ->> 'order_id')::uuid;
  perform th.become(null, 'postgres');
  perform th.eq((select state from public.orders where id = o), 'Uttar Pradesh', 'state is saved on the order');
  perform th.eq((select customer_name from public.orders where id = o), 'Ravi  Kumar', 'name is trimmed');
  perform th.eq((select notes from public.orders where id = o), 'Call before delivery', 'order notes saved');
  perform th.eq((select status from public.orders where id = o), 'pending', 'new order starts as pending');
  perform th.eq((select payment_status from public.orders where id = o), 'unpaid', 'new order starts unpaid');
  perform th.eq((select stock::text from public.products where id = pc), '5', 'placing an order does not touch stock');

  perform th.become(null, 'anon');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','cod','12 Main Road','Ghazipur','233001',null,null)$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1))), 'state', 'COD without State rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','whatsapp','12 Main Road','Ghazipur','233001',null,'U')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1))), 'state', 'WhatsApp order with 1-letter State rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','whatsapp','12 Main Road','Ghazipur','23300',null,'Bihar')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1))), 'PIN', 'bad PIN rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','online','12 Main Road','Ghazipur','233001',null,'Bihar')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1))), 'not available', 'online payment stays disabled until a gateway is wired in');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112',null)$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1))), 'not available', 'missing payment method rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 6))), 'left in stock', 'quantity above stock rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 101))), 'Invalid quantity', 'quantity above 100 rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 0))), 'Invalid quantity', 'zero quantity rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9811111112','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', -2))), 'Invalid quantity', 'negative quantity rejected');
  perform th.fails($q$select public.place_order('{"a":1}'::jsonb,'Bob','9811111112','shop_pickup')$q$, 'cart is empty or invalid', 'non-array cart rejected');
  perform th.fails($q$select public.place_order('[{"product_id":"not-a-uuid","quantity":1}]'::jsonb,'Bob','9811111112','shop_pickup')$q$, 'uuid', 'garbage product id rejected');

  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 1), jsonb_build_object('product_id', pb, 'quantity', 1)),
        'Pickup Pal', '9811111113', 'shop_pickup', 'ignored address', 'ignored city', '233001', null, 'ignored state');
  o := (r ->> 'order_id')::uuid;
  perform th.become(null, 'postgres');
  perform th.eq((select coalesce(delivery_address, city, state, pincode, '-') from public.orders where id = o), '-', 'shop pickup stores no address/city/state/pin');

  perform th.become(null, 'anon');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', pb, 'quantity', 1)),
        'WA Buyer', '9811111114', 'whatsapp', '7 Lane', 'Varanasi', '221001', null, 'Uttar Pradesh');
  perform th.become(null, 'postgres');
  perform th.eq((select payment_method from public.orders where id = (r ->> 'order_id')::uuid), 'whatsapp', 'WhatsApp confirmation order saved');
  perform th.fails($q$insert into public.orders (customer_name, customer_phone, payment_method, state) values ('Direct','9811111119','cod','X')$q$, '23514', 'state shorter than 2 chars blocked by constraint');

  raise notice '--- order history visibility';
  perform th.become(D1, 'authenticated');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', pc, 'quantity', 2)), 'Dev One', '9811111115', 'cod', '1 Road', 'Patna', '800001', null, 'Bihar');
  o := (r ->> 'order_id')::uuid;
  perform th.eq((select state from public.orders where id = o), 'Bihar', 'customer reads own order incl. State');
  perform th.eq(th.n('select 1 from public.orders'), '1', 'customer history shows only own orders');
  perform th.eq(th.n(format('select 1 from public.order_items where order_id = %L', o)), '1', 'customer reads own order items');
  perform th.become(D2, 'authenticated');
  perform th.eq(th.n('select 1 from public.orders'), '0', 'other customer cannot see it');
  perform th.become(null, 'anon');
  perform th.fails('select * from public.orders', '42501', 'guest cannot list orders (confirmation screen uses the RPC result)');
  perform th.become(null, 'postgres');
end $$;

-- ===================== inventory =====================
do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; D1 uuid := '00000000-0000-0000-0000-0000000000d1';
        pc uuid; pb uuid; r jsonb; o uuid; rel text;
begin
  raise notice '--- admin_adjust_stock (atomic) + order confirmation';
  select id into pc from public.products where sku = 'P4-001';
  select id into pb from public.products where sku = 'P4-002';

  perform th.become(D1, 'authenticated');
  perform th.fails(format('select public.admin_adjust_stock(%L, 5)', pc), '42501', 'customer cannot adjust stock');
  perform th.become(null, 'anon');
  perform th.fails(format('select public.admin_adjust_stock(%L, 5)', pc), '42501', 'anon cannot adjust stock');

  perform th.become(A, 'authenticated');
  perform th.eq(public.admin_adjust_stock(pc, 10)::text, '15', 'admin adds stock (+10 on 5)');
  perform th.eq(public.admin_adjust_stock(pc, -3)::text, '12', 'admin removes stock (-3)');
  perform th.fails(format('select public.admin_adjust_stock(%L, -13)', pc), 'cannot go below zero', 'cannot remove more than available');
  perform th.eq((select stock::text from public.products where id = pc), '12', 'failed adjustment leaves stock untouched');
  perform th.fails(format('select public.admin_adjust_stock(%L, 0)', pc), 'quantity', 'zero adjustment rejected');
  perform th.fails(format('select public.admin_adjust_stock(%L, 1000000)', pc), 'quantity', 'absurd adjustment rejected');
  perform th.fails('select public.admin_adjust_stock(gen_random_uuid(), 1)', 'not found', 'unknown product rejected');

  -- confirmation deducts exactly once; adjustment afterwards works on the current value (no lost update)
  select id into o from public.orders where customer_name = 'Dev One' limit 1;     -- 2 x P4-001
  update public.orders set status = 'confirmed' where id = o;
  perform th.eq((select stock::text from public.products where id = pc), '10', 'confirming the order deducts 2 units (12 -> 10)');
  perform th.eq(public.admin_adjust_stock(pc, 5)::text, '15', 'adjustment after confirmation builds on the new value');
  update public.orders set status = 'processing' where id = o;
  perform th.eq((select stock::text from public.products where id = pc), '15', 'later status change does not deduct again');
  update public.orders set status = 'cancelled' where id = o;
  perform th.eq((select stock::text from public.products where id = pc), '17', 'cancelling restores the 2 units');

  -- last unit: two pending orders, only one can be confirmed
  perform th.eq((select stock::text from public.products where id = pb), '1', 'P4-002 has exactly 1 unit');
  update public.orders set status = 'confirmed' where customer_name = 'Pickup Pal';    -- 1 x P4-001 + 1 x P4-002
  perform th.eq((select stock::text from public.products where id = pb), '0', 'last unit sold');
  perform th.fails($q$update public.orders set status = 'confirmed' where customer_name = 'WA Buyer'$q$, 'Insufficient stock', 'last unit cannot be sold twice');
  perform th.eq((select status from public.orders where customer_name = 'WA Buyer'), 'pending', 'rejected confirmation rolls back');
  perform th.eq((select stock::text from public.products where id = pb), '0', 'stock is not negative');
  perform th.become(null, 'postgres');

  -- out-of-stock products are still readable (storefront shows "Out of stock") but cannot be ordered
  perform th.become(null, 'anon');
  perform th.eq(th.n(format('select 1 from public.products where id = %L and stock = 0 and is_published', pb)), '1', 'out-of-stock product remains visible');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Late Buyer','9811111116','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', pb, 'quantity', 1))), 'left in stock', 'out-of-stock product cannot be ordered');
  perform th.become(null, 'postgres');
end $$;

-- ===================== reviews =====================
do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1';
        D1 uuid := '00000000-0000-0000-0000-0000000000d1'; D2 uuid := '00000000-0000-0000-0000-0000000000d2'; D3 uuid := '00000000-0000-0000-0000-0000000000d3';
        pc uuid; r1 uuid; r2 uuid; s jsonb;
begin
  raise notice '--- reviews: summary, photos, eligibility';
  select id into pc from public.products where sku = 'P4-001';

  perform th.become(null, 'anon');
  s := public.review_summary(pc);
  perform th.eq(s ->> 'total', '0', 'summary: no reviews yet -> total 0 (never fabricated)');
  perform th.eq(s ->> 'average', '0', 'summary: average 0 when there are no reviews');
  perform th.become(null, 'postgres');

  -- D1 has a delivered order for pc -> verified; D2 never bought it -> not verified
  update public.orders set status = 'delivered' where customer_name = 'Dev One';     -- was cancelled above; a delivered order deducts again
  perform th.become(D1, 'authenticated');
  insert into public.reviews (product_id, user_id, rating, comment, image_paths)
    values (pc, D1, 5, 'Charges fast', array[D1 || '/' || gen_random_uuid() || '.jpg', D1 || '/' || gen_random_uuid() || '.webp']) returning id into r1;
  perform th.eq((select is_verified::text from public.reviews where id = r1), 'true', 'buyer with a delivered order gets the verified badge');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 4, array[%L,%L,%L,%L])$q$, pc, D1, D1 || '/' || gen_random_uuid() || '.jpg', D1 || '/' || gen_random_uuid() || '.jpg', D1 || '/' || gen_random_uuid() || '.jpg', D1 || '/' || gen_random_uuid() || '.jpg'), '23514', 'max 3 review photos');
  perform th.become(D2, 'authenticated');
  insert into public.reviews (product_id, user_id, rating, comment) values (pc, D2, 2, 'Meh') returning id into r2;
  perform th.eq((select is_verified::text from public.reviews where id = r2), 'false', 'non-buyer review is NOT marked verified');

  perform th.become(null, 'anon');
  s := public.review_summary(pc);
  perform th.eq(s ->> 'total', '2', 'summary counts approved reviews');
  perform th.eq(s ->> 'average', '3.50', 'summary average = (5+2)/2');
  perform th.eq(s #>> '{distribution,5}', '1', 'distribution: one 5-star');
  perform th.eq(s #>> '{distribution,2}', '1', 'distribution: one 2-star');
  perform th.eq(s #>> '{distribution,3}', '0', 'distribution: zero 3-star');
  perform th.eq((select rating_avg::text from public.products where id = pc), '3.50', 'product rating average kept in sync by trigger');
  perform th.eq((select review_count::text from public.products where id = pc), '2', 'product review_count kept in sync');

  perform th.become(A, 'authenticated');
  update public.reviews set status = 'hidden' where id = r2;                         -- admin moderation
  perform th.become(null, 'anon');
  perform th.eq(public.review_summary(pc) ->> 'total', '1', 'hidden review leaves the summary');
  perform th.eq((select rating_avg::text from public.products where id = pc), '5.00', 'hidden review leaves the product average');
  perform th.eq(th.n(format('select 1 from public.reviews where id = %L', r2)), '0', 'hidden review invisible to the public');
  perform th.become(D2, 'authenticated');
  perform th.eq(th.n(format('select 1 from public.reviews where id = %L', r2)), '1', 'author can still see own hidden review');
  perform th.eq(th.affected(format($q$update public.reviews set status = 'approved', rating = 5 where id = %L$q$, r2)), '0', 'author cannot un-hide or edit own review');
  -- delete own review, then review again
  perform th.eq(th.affected(format('delete from public.reviews where id = %L', r2)), '1', 'author can delete own review');
  insert into public.reviews (product_id, user_id, rating) values (pc, D2, 4);
  perform th.become(D3, 'authenticated');
  perform th.eq(th.affected(format('delete from public.reviews where id = %L', r1)), '0', 'cannot delete someone else''s review');
  perform th.become(null, 'postgres');
end $$;

-- ===================== service bookings =====================
do $$
declare D1 uuid := '00000000-0000-0000-0000-0000000000d1'; A uuid := '00000000-0000-0000-0000-0000000000a1'; k text; total_before bigint;
begin
  raise notice '--- service bookings';
  select count(*) into total_before from public.service_bookings;
  perform th.become(null, 'anon');
  foreach k in array array['repair','lamination','accessories','wedding-cards','photo','forms'] loop
    insert into public.service_bookings (customer_name, customer_phone, service_key, service_title, device_model, details)
      values ('Guest ' || k, '98222222' || (10 + array_position(array['repair','lamination','accessories','wedding-cards','photo','forms'], k)), k, 'Service ' || k, case when k = 'repair' then 'Redmi Note 10' end, 'Details for ' || k);
  end loop;
  perform th.become(null, 'postgres');
  perform th.eq((select count(*)::text from public.service_bookings where customer_name like 'Guest %'), '6', 'all six service types can be booked by a guest');
  perform th.become(null, 'anon');
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('X Y','9822222222','hacking','Hacking')$q$, '23514', 'unknown service type rejected');
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title, status) values ('X Y','9822222222','repair','Repair','completed')$q$, '42501', 'guest cannot pre-set booking status');
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('X Y','12345','repair','Repair')$q$, '23514', 'invalid phone rejected');
  perform th.fails('select * from public.service_bookings', '42501', 'guest cannot list bookings');
  perform th.become(D1, 'authenticated');
  insert into public.service_bookings (user_id, customer_name, customer_phone, service_key, service_title) values (D1, 'Dev One', '9822222223', 'forms', 'Online Form Services');
  perform th.eq(th.n('select 1 from public.service_bookings'), '1', 'customer sees only own bookings');
  perform th.fails($q$insert into public.service_bookings (user_id, customer_name, customer_phone, service_key, service_title) values ('00000000-0000-0000-0000-0000000000d2','Spoof','9822222224','forms','Forms')$q$, '42501', 'cannot book on behalf of another user id');
  perform th.eq(th.affected($q$update public.service_bookings set status = 'cancelled'$q$), '0', 'customer cannot change booking status');
  perform th.become(A, 'authenticated');
  perform th.eq(th.n('select 1 from public.service_bookings'), (total_before + 7)::text, 'admin sees every booking (existing + 6 guest + 1 customer)');
  perform th.eq(th.affected($q$update public.service_bookings set status = 'in_progress' where customer_name = 'Guest repair'$q$), '1', 'admin moves booking to In progress');
  perform th.become(null, 'postgres');
end $$;
