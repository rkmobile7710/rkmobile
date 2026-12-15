-- LOCAL TEST: RLS, constraints, triggers, RPC, storage policies.  Any failure aborts the run.
create schema th; grant usage on schema th to public;

create function th.become(uid uuid, r text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false);
  perform set_config('request.jwt.claim.role', r, false);
  execute format('set role %I', case when r in ('anon','authenticated') then r else 'postgres' end);
end $$;

-- run sql, require it to FAIL with SQLSTATE or message containing `expect`
create function th.fails(sql text, expect text, label text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if sqlstate = expect or sqlerrm ilike '%' || expect || '%' then
      raise notice 'ok   (blocked) %', label; return;
    end if;
    raise exception 'TEST "%": failed with [%] % but expected [%]', label, sqlstate, sqlerrm, expect;
  end;
  raise exception 'TEST "%": statement SUCCEEDED but must be blocked', label;
end $$;

create function th.eq(actual text, expected text, label text) returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'TEST "%": got [%] expected [%]', label, actual, expected;
  end if;
  raise notice 'ok   %', label;
end $$;

create function th.n(sql text) returns text language plpgsql as $$
declare c bigint;
begin execute 'select count(*) from (' || sql || ') s' into c; return c::text; end $$;

create function th.affected(sql text) returns text language plpgsql as $$
declare c bigint;
begin execute sql; get diagnostics c = row_count; return c::text; end $$;

-- ===================== setup (as postgres, like the SQL editor) =====================
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@rk.test', '{"full_name":"Rahul"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'c1@rk.test',    '{"full_name":"Customer One","role":"admin"}'),   -- malicious metadata
  ('00000000-0000-0000-0000-0000000000c2', 'c2@rk.test',    '{"full_name":"Customer Two"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1'; C2 uuid := '00000000-0000-0000-0000-0000000000c2';
begin
  raise notice '--- profiles & roles';
  perform th.eq((select role::text from public.profiles where id = C1), 'customer', 'signup metadata cannot make an admin');
  perform th.eq((select full_name from public.profiles where id = C1), 'Customer One', 'profile created from signup name');

  perform th.become(C1, 'authenticated');
  perform th.fails($q$update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c1'$q$, '42501', 'customer cannot self-promote to admin');
  perform th.eq(th.affected($q$update public.profiles set full_name = 'C One', phone = '9876543210' where id = auth.uid()$q$), '1', 'customer edits own profile');
  perform th.fails($q$update public.profiles set phone = '12345' where id = auth.uid()$q$, '23514', 'invalid phone rejected');
  perform th.eq(th.n('select 1 from public.profiles'), '1', 'customer sees only own profile');
  perform th.eq(th.affected($q$update public.profiles set full_name = 'hacked' where id = '00000000-0000-0000-0000-0000000000c2'$q$), '0', 'customer cannot edit others profile');
  perform th.fails($q$insert into public.profiles (id, role) values (gen_random_uuid(), 'admin')$q$, '42501', 'customer cannot insert profiles');
  perform th.become(A, 'authenticated');
  perform th.eq(th.n('select 1 from public.profiles'), '3', 'admin sees all profiles');
  perform th.become(null, 'anon');
  perform th.fails('select * from public.profiles', '42501', 'anon cannot read profiles');
  perform th.become(null, 'postgres');
end $$;

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1';
        cat uuid; cat2 uuid; p1 uuid; p2 uuid; p3 uuid;
begin
  raise notice '--- catalogue: categories / products / images';
  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.categories'), '9', 'anon sees 9 default categories');
  perform th.fails($q$insert into public.categories (name) values ('Hack')$q$, '42501', 'anon cannot add category');
  perform th.become(C1, 'authenticated');
  perform th.fails($q$insert into public.categories (name) values ('Hack')$q$, '42501', 'customer cannot add category');
  perform th.eq(th.affected($q$update public.categories set name = 'X1' where slug = 'smartphones'$q$), '0', 'customer cannot rename category');
  perform th.eq(th.affected($q$delete from public.categories where slug = 'smartphones'$q$), '0', 'customer cannot delete category');

  perform th.become(A, 'authenticated');
  insert into public.categories (name, icon) values ('Power Banks', 'Plug') returning id into cat;
  perform th.eq((select slug from public.categories where id = cat), 'power-banks', 'slug auto-generated');
  perform th.fails($q$insert into public.categories (name) values ('power banks')$q$, '23505', 'duplicate category name (case-insensitive)');
  update public.categories set name = 'Power Banks 2' where id = cat;
  perform th.eq((select slug from public.categories where id = cat), 'power-banks', 'slug stays stable on rename');
  select id into cat2 from public.categories where slug = 'data-cables';

  insert into public.products (category_id, name, sku, brand, price, mrp, stock, specs, is_featured)
    values (cat2, 'Braided Type-C Cable', 'RK-0001', 'Boat', 199, 499, 10, '{"Length":"1.5 m"}', true) returning id into p1;
  insert into public.products (category_id, name, sku, price, mrp, stock) values (cat2, 'Micro USB Cable', 'RK-0002', 99, 149, 2) returning id into p2;
  insert into public.products (category_id, name, sku, price, mrp, stock, is_published) values (cat2, 'Draft Cable', 'RK-0003', 50, 60, 5, false) returning id into p3;
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Bad Price','RK-9',500,100,1 from public.categories limit 1$q$, '23514', 'mrp below price rejected');
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Dup Sku','rk-0001',5,10,1 from public.categories limit 1$q$, '23505', 'duplicate SKU (case-insensitive)');
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Neg Stock','RK-8',5,10,-1 from public.categories limit 1$q$, '23514', 'negative stock rejected');
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Zero Price','RK-7',0,10,1 from public.categories limit 1$q$, '23514', 'zero price rejected');
  perform th.fails(format($q$delete from public.categories where id = %L$q$, cat2), '23503', 'category with products cannot be deleted');
  insert into public.product_images (product_id, storage_path, sort_order) values (p1, p1 || '/a.jpg', 0), (p3, p3 || '/b.jpg', 0);
  perform th.eq(th.n('select 1 from public.products'), '3', 'admin sees drafts too');

  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.products'), '2', 'anon sees only published products');
  perform th.eq(th.n('select 1 from public.product_images'), '1', 'anon sees images of published products only');
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Anon Product','RK-6',5,10,1 from public.categories limit 1$q$, '42501', 'anon cannot add product');
  perform th.become(C1, 'authenticated');
  perform th.fails($q$insert into public.products (category_id,name,sku,price,mrp,stock) select id,'Cust Product','RK-5',5,10,1 from public.categories limit 1$q$, '42501', 'customer cannot add product');
  perform th.eq(th.affected($q$update public.products set price = 1, stock = 999 where sku = 'RK-0001'$q$), '0', 'customer cannot change price/stock');
  perform th.eq(th.affected($q$delete from public.products where sku = 'RK-0001'$q$), '0', 'customer cannot delete product');
  perform th.fails($q$insert into public.product_images (product_id, storage_path) select id, 'x/evil.jpg' from public.products limit 1$q$, '42501', 'customer cannot add product image row');

  perform th.become(A, 'authenticated');
  update public.categories set is_visible = false where slug = 'mobile-skins';
  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.categories'), '9', 'hidden category not listed for anon (9 = 9 default - 1 + new Power Banks)');
  perform th.become(A, 'authenticated');
  perform th.eq(th.n('select 1 from public.categories'), '10', 'admin still sees hidden category');
  perform th.become(null, 'postgres');
end $$;

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1'; C2 uuid := '00000000-0000-0000-0000-0000000000c2';
        p1 uuid; p2 uuid; r jsonb; o1 uuid; o2 uuid; o3 uuid;
begin
  raise notice '--- orders, place_order, inventory';
  select id into p1 from public.products where sku = 'RK-0001';
  select id into p2 from public.products where sku = 'RK-0002';

  -- guest order
  perform th.become(null, 'anon');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', p1, 'quantity', 3)), 'Guest Buyer', '9000000001', 'cod', '12 Main Road', 'Ghazipur', '233001', null, 'Uttar Pradesh');
  perform th.eq(left(r ->> 'order_number', 3), 'RK-', 'guest order gets RK- order number');
  perform th.eq(r ->> 'total', '597.00', 'total computed by the database (3 x 199)');
  o1 := (r ->> 'order_id')::uuid;
  perform th.fails($q$insert into public.orders (customer_name, customer_phone, payment_method, total) values ('Hacker','9000000002','cod',1)$q$, '42501', 'anon cannot insert into orders directly');
  perform th.fails('select * from public.orders', '42501', 'anon cannot read orders');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9000000003','cod','Addr line','City','233001', null, 'Uttar Pradesh')$q$, jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 5))), 'left in stock', 'cannot order more than stock');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','1234','cod','Addr line','City','233001', null, 'Uttar Pradesh')$q$, jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 1))), 'valid 10-digit', 'bad phone rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9000000003','cod',null,null,null)$q$, jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 1))), 'delivery address', 'COD needs address');
  perform th.fails($q$select public.place_order('[]'::jsonb,'Bob','9000000003','shop_pickup')$q$, 'cart is empty', 'empty cart rejected');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9000000003','online','Addr line','City','233001', null, 'Uttar Pradesh')$q$, jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 1))), 'not available', 'online payment not enabled yet');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9000000003','shop_pickup')$q$, jsonb_build_array(jsonb_build_object('product_id', (select id from public.products where sku='RK-0003' union all select gen_random_uuid() limit 1), 'quantity', 1))), 'no longer available', 'unpublished/unknown product rejected');

  -- COD switch
  perform th.become(A, 'authenticated');
  update public.shop_settings set cod_enabled = false;
  perform th.become(null, 'anon');
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Bob','9000000003','cod','Addr line','City','233001', null, 'Uttar Pradesh')$q$, jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 1))), 'Cash on delivery', 'COD refused when admin disables it');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 2)), 'Pickup Guy', '9000000004', 'shop_pickup');
  o3 := (r ->> 'order_id')::uuid;
  perform th.become(A, 'authenticated');
  update public.shop_settings set cod_enabled = true;

  -- logged-in customers
  perform th.become(C1, 'authenticated');
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', p1, 'quantity', 2), jsonb_build_object('product_id', p1, 'quantity', 1)), 'Customer One', '9876543210', 'cod', '5 Lane', 'Ghazipur', '233001', null, 'Uttar Pradesh');
  o2 := (r ->> 'order_id')::uuid;
  perform th.eq((select quantity::text from public.order_items where order_id = o2), '3', 'duplicate cart lines merged');
  perform th.eq(th.n('select 1 from public.orders'), '1', 'customer sees only own order');
  perform th.eq(th.n('select 1 from public.order_items'), '1', 'customer sees only own order items');
  perform th.eq(th.affected(format($q$update public.orders set status = 'delivered', total = 1 where id = %L$q$, o2)), '0', 'customer cannot edit own order');
  perform th.fails(format($q$delete from public.orders where id = %L$q$, o2), '42501', 'customer cannot delete orders');
  perform th.become(C2, 'authenticated');
  perform th.eq(th.n('select 1 from public.orders'), '0', 'other customer sees no foreign orders');
  perform th.eq(th.n('select 1 from public.order_items'), '0', 'other customer sees no foreign order items');

  -- admin
  perform th.become(A, 'authenticated');
  perform th.eq(th.n('select 1 from public.orders'), '3', 'admin sees all orders');
  perform th.eq((select stock::text from public.products where id = p1), '10', 'stock untouched while pending');

  update public.orders set status = 'confirmed' where id = o1;                      -- 3 units
  perform th.eq((select stock::text from public.products where id = p1), '7', 'confirm deducts stock');
  perform th.eq((select sold_count::text from public.products where id = p1), '3', 'sold_count increases');
  update public.orders set status = 'shipped' where id = o1;
  perform th.eq((select stock::text from public.products where id = p1), '7', 'later status changes do not deduct twice');
  update public.orders set status = 'cancelled' where id = o1;
  perform th.eq((select stock::text from public.products where id = p1), '10', 'cancel restores stock');
  perform th.eq((select sold_count::text from public.products where id = p1), '0', 'cancel reverses sold_count');

  -- overselling: p2 has stock 2; two pending orders of 2 each
  r := public.place_order(jsonb_build_array(jsonb_build_object('product_id', p2, 'quantity', 2)), 'Second Pickup', '9000000005', 'shop_pickup');
  update public.orders set status = 'confirmed' where id = o3;
  perform th.eq((select stock::text from public.products where id = p2), '0', 'stock reaches 0');
  perform th.fails(format($q$update public.orders set status = 'confirmed' where id = %L$q$, (r ->> 'order_id')::uuid), 'Insufficient stock', 'second confirmation blocked: no overselling');
  perform th.eq((select status from public.orders where id = (r ->> 'order_id')::uuid), 'pending', 'blocked order stays pending (rolled back)');
  perform th.fails($q$update public.products set stock = -1 where sku = 'RK-0002'$q$, '23514', 'stock can never go negative');
  perform th.become(null, 'postgres');
end $$;

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1'; C2 uuid := '00000000-0000-0000-0000-0000000000c2';
        p1 uuid; rid uuid;
begin
  raise notice '--- reviews';
  select id into p1 from public.products where sku = 'RK-0001';

  perform th.become(null, 'anon');
  perform th.fails(format($q$insert into public.reviews (product_id, rating) values (%L, 5)$q$, p1), '42501', 'anon cannot review');

  perform th.become(C2, 'authenticated');
  insert into public.reviews (product_id, user_id, rating, comment, is_verified, status, customer_name)
    values (p1, C2, 5, 'Great', true, 'hidden', 'Fake Name') returning id into rid;
  perform th.eq((select is_verified::text from public.reviews where id = rid), 'false', 'unverified: client cannot fake verified flag (no delivered order)');
  perform th.eq((select status from public.reviews where id = rid), 'approved', 'client cannot pre-hide / choose status');
  perform th.eq((select customer_name from public.reviews where id = rid), 'Customer T.', 'public name = first name + last initial, from profile (not client)');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating) values (%L, %L, 4)$q$, p1, C1), '42501', 'cannot post a review as someone else');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating) values (%L, %L, 4)$q$, p1, C2), '23505', 'one review per user per product');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating) values (%L, %L, 9)$q$, (select id from public.products where sku='RK-0002'), C2), '23514', 'rating must be 1-5');

  -- C1 gets a delivered order => verified
  perform th.become(A, 'authenticated');
  update public.orders set status = 'delivered' where customer_name = 'Customer One';
  perform th.become(C1, 'authenticated');
  insert into public.reviews (product_id, user_id, rating, comment) values (p1, C1, 3, 'Okay');
  perform th.eq((select is_verified::text from public.reviews where user_id = C1), 'true', 'delivered purchase => verified review');
  perform th.eq((select rating_avg::text from public.products where id = p1), '4.00', 'average rating = (5+3)/2');
  perform th.eq((select review_count::text from public.products where id = p1), '2', 'review_count updated');
  perform th.eq(th.affected($q$update public.reviews set status = 'hidden', rating = 1 where user_id = auth.uid()$q$), '0', 'customer cannot edit/moderate reviews');
  perform th.eq(th.affected($q$delete from public.reviews where user_id = '00000000-0000-0000-0000-0000000000c2'$q$), '0', 'customer cannot delete others review');

  perform th.become(A, 'authenticated');
  update public.reviews set status = 'hidden' where user_id = C2;
  perform th.eq((select rating_avg::text from public.products where id = p1), '3.00', 'hiding a review recalculates rating');
  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.reviews'), '1', 'anon sees approved reviews only');
  perform th.become(C2, 'authenticated');
  perform th.eq(th.n('select 1 from public.reviews'), '2', 'author still sees own hidden review');
  perform th.become(A, 'authenticated');
  delete from public.reviews where user_id = C2;
  perform th.eq((select review_count::text from public.products where id = p1), '1', 'deleting a review recalculates count');
  perform th.become(null, 'postgres');
end $$;

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1'; C2 uuid := '00000000-0000-0000-0000-0000000000c2'; p1 uuid;
begin
  raise notice '--- wishlists, banners, settings, service bookings';
  select id into p1 from public.products where sku = 'RK-0001';
  perform th.become(C1, 'authenticated');
  insert into public.wishlists (user_id, product_id) values (C1, p1);
  perform th.fails(format($q$insert into public.wishlists (user_id, product_id) values (%L, %L)$q$, C2, p1), '42501', 'cannot add to someone elses wishlist');
  perform th.fails(format($q$insert into public.wishlists (user_id, product_id) values (%L, %L)$q$, C1, p1), '23505', 'no duplicate wishlist rows');
  perform th.become(C2, 'authenticated');
  perform th.eq(th.n('select 1 from public.wishlists'), '0', 'wishlist is private');
  perform th.eq(th.affected('delete from public.wishlists'), '0', 'cannot delete others wishlist');
  perform th.become(null, 'anon');
  perform th.fails('select * from public.wishlists', '42501', 'anon has no wishlist access');

  perform th.become(A, 'authenticated');
  insert into public.banners (title, subtitle, link_url, is_active, sort_order) values ('Big Sale', 'Chargers', '/products', true, 1), ('Old Banner', null, '/services', false, 2);
  perform th.fails($q$insert into public.banners (title, link_url) values ('Bad Link', 'javascript:alert(1)')$q$, '23514', 'banner link must be a path or https URL');
  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.banners'), '1', 'anon sees active banners only');
  perform th.become(C1, 'authenticated');
  perform th.fails($q$insert into public.banners (title) values ('Cust Banner')$q$, '42501', 'customer cannot add banner');
  perform th.eq(th.affected('delete from public.banners'), '0', 'customer cannot delete banners');

  perform th.become(null, 'anon');
  perform th.eq(th.n('select 1 from public.shop_settings'), '1', 'anon reads shop settings');
  perform th.become(C1, 'authenticated');
  perform th.eq(th.affected($q$update public.shop_settings set shop_name = 'Hacked'$q$), '0', 'customer cannot edit settings');
  perform th.fails($q$insert into public.shop_settings (id) values (2)$q$, '42501', 'no extra settings rows');
  perform th.become(A, 'authenticated');
  perform th.eq(th.affected($q$update public.shop_settings set whatsapp_number = '919876543210', phone = '9876543210', facebook_url = 'https://facebook.com/rk'$q$), '1', 'admin updates settings');
  perform th.fails($q$update public.shop_settings set whatsapp_number = '12ab'$q$, '23514', 'invalid whatsapp number rejected');
  perform th.fails($q$update public.shop_settings set maps_url = 'javascript:1'$q$, '23514', 'maps url must be https');
  perform th.become(null, 'anon');
  perform th.eq((select whatsapp_number from public.shop_settings), '919876543210', 'settings change visible to storefront');

  -- service bookings
  perform th.become(null, 'anon');
  insert into public.service_bookings (customer_name, customer_phone, service_key, service_title, device_model, details)
    values ('Walk In', '9000000009', 'repair', 'Mobile Hardware Repairing', 'Redmi Note 10', 'Screen broken');
  perform th.fails('select * from public.service_bookings', '42501', 'anon cannot read bookings');
  perform th.fails(format($q$insert into public.service_bookings (user_id, customer_name, customer_phone, service_key, service_title) values (%L,'X Y','9000000009','repair','Repair')$q$, C1), '42501', 'anon cannot attach a booking to a user');
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title, status) values ('X Y','9000000009','repair','Repair','completed')$q$, '42501', 'cannot self-set booking status');
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('X Y','9000000009','nonsense','Repair')$q$, '23514', 'unknown service rejected');
  perform th.become(C1, 'authenticated');
  insert into public.service_bookings (user_id, customer_name, customer_phone, service_key, service_title) values (C1, 'Customer One', '9876543210', 'photo', 'Photo Printing & Framing');
  perform th.eq(th.n('select 1 from public.service_bookings'), '1', 'customer sees own bookings only');
  perform th.eq(th.affected($q$update public.service_bookings set status = 'completed'$q$), '0', 'customer cannot change booking status');
  perform th.become(A, 'authenticated');
  perform th.eq(th.n('select 1 from public.service_bookings'), '2', 'admin sees all bookings');
  perform th.eq(th.affected($q$update public.service_bookings set status = 'contacted' where customer_name = 'Walk In'$q$), '1', 'admin updates booking status');
  perform th.become(null, 'postgres');
end $$;

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1'; C1 uuid := '00000000-0000-0000-0000-0000000000c1';
begin
  raise notice '--- storage';
  perform th.eq(th.n('select 1 from storage.buckets'), '4', 'four buckets created');
  perform th.eq((select file_size_limit::text from storage.buckets where id = 'product-images'), '2097152', '2 MB bucket limit');
  perform th.become(C1, 'authenticated');
  perform th.fails($q$insert into storage.objects (bucket_id, name) values ('product-images', 'x/evil.jpg')$q$, '42501', 'customer cannot upload product images');
  perform th.fails($q$insert into storage.objects (bucket_id, name) values ('banners', 'evil.jpg')$q$, '42501', 'customer cannot upload banners');
  perform th.fails($q$insert into storage.objects (bucket_id, name) values ('category-images', 'evil.jpg')$q$, '42501', 'customer cannot upload category images');
  insert into storage.objects (bucket_id, name) values ('review-images', C1 || '/photo1.jpg');
  perform th.fails(format($q$insert into storage.objects (bucket_id, name) values ('review-images', %L)$q$, '00000000-0000-0000-0000-0000000000c2/photo.jpg'), '42501', 'customer cannot upload into another users folder');
  perform th.fails($q$insert into storage.objects (bucket_id, name) values ('review-images', 'loose.jpg')$q$, '42501', 'review upload must be inside own folder');
  perform th.become(A, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('product-images', 'p/ok.jpg'), ('banners', 'b.jpg'), ('category-images', 'c.jpg');
  perform th.eq(th.affected($q$delete from storage.objects where bucket_id = 'review-images'$q$), '1', 'admin can delete review images');
  perform th.become(null, 'anon');
  perform th.fails($q$insert into storage.objects (bucket_id, name) values ('product-images', 'anon.jpg')$q$, '42501', 'anon cannot upload anything');
  perform th.become(null, 'postgres');
end $$;
