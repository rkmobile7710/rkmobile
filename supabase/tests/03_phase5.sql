-- LOCAL TEST (Phase 5): hardening + performance additions of migration 0007. Any failure aborts the run.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@rk.test', '{"full_name":"  ravi   kumar singh "}'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@rk.test', '{"full_name":"Single"}'),
  ('00000000-0000-0000-0000-0000000000e3', 'e3@rk.test', '{}');
insert into public.products (category_id, name, sku, price, mrp, stock)
  select id, 'P5 Earbuds', 'P5-001', 400, 500, 50 from public.categories where slug = 'earbuds-neckbands';
insert into public.products (category_id, name, sku, price, mrp, stock, is_published)
  select id, 'P5 Hidden', 'P5-002', 100, 100, 5, false from public.categories where slug = 'earbuds-neckbands';

do $$
declare A uuid := '00000000-0000-0000-0000-0000000000a1';
begin
  raise notice '--- banners: link validation';
  perform th.become(A, 'authenticated');
  insert into public.banners (title, link_url) values ('Ok relative', '/products?sort=newest'), ('Ok home', '/'), ('Ok https', 'https://example.com/offer?a=1');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', '//evil.example.com')$q$, '23514', 'protocol-relative banner link rejected');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', '/\evil.example.com')$q$, '23514', 'backslash banner link rejected');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', 'javascript:alert(1)')$q$, '23514', 'javascript: banner link rejected');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', 'http://example.com')$q$, '23514', 'plain http banner link rejected');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', 'https://')$q$, '23514', 'empty https host rejected');
  perform th.fails($q$insert into public.banners (title, link_url) values ('Evil', '/has space')$q$, '23514', 'banner link with spaces rejected');
  perform th.become(null, 'postgres');
end $$;

do $$
declare E1 uuid := '00000000-0000-0000-0000-0000000000e1'; E2 uuid := '00000000-0000-0000-0000-0000000000e2'; E3 uuid := '00000000-0000-0000-0000-0000000000e3';
        p5 uuid; rid uuid;
begin
  raise notice '--- reviewer display name';
  perform th.eq(public.display_name('Ravi Kumar'), 'Ravi K.', 'display_name: first name + last initial');
  perform th.eq(public.display_name('  ravi   kumar singh '), 'ravi S.', 'display_name: collapses spaces, uses last word initial');
  perform th.eq(public.display_name('Single'), 'Single', 'display_name: single word kept');
  perform th.eq(public.display_name(null), 'Customer', 'display_name: null -> Customer');
  perform th.eq(public.display_name('   '), 'Customer', 'display_name: blank -> Customer');
  select id into p5 from public.products where sku = 'P5-001';

  perform th.become(E1, 'authenticated');
  insert into public.reviews (product_id, user_id, rating, comment) values (p5, E1, 5, 'Nice') returning id into rid;
  perform th.eq((select customer_name from public.reviews where id = rid), 'ravi S.', 'review shows first name + initial only');
  perform th.become(null, 'anon');
  perform th.eq((select customer_name from public.reviews where id = rid), 'ravi S.', 'public sees the short name, never the full name');
  perform th.become(E2, 'authenticated');
  insert into public.reviews (product_id, user_id, rating) values (p5, E2, 4) returning id into rid;
  perform th.eq((select customer_name from public.reviews where id = rid), 'Single', 'single-word name kept');
  perform th.become(E3, 'authenticated');
  insert into public.reviews (product_id, user_id, rating) values (p5, E3, 3) returning id into rid;
  perform th.eq((select customer_name from public.reviews where id = rid), 'Customer', 'no profile name -> "Customer"');
  perform th.become(null, 'postgres');
  delete from public.reviews where product_id = p5;

  raise notice '--- review photo paths';
  perform th.become(E1, 'authenticated');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 5, array[%L])$q$, p5, E1, E2 || '/' || gen_random_uuid() || '.jpg'), '23514', 'photo inside ANOTHER user''s folder rejected');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 5, array['product-images/x.jpg'])$q$, p5, E1), '23514', 'arbitrary path rejected');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 5, array[%L])$q$, p5, E1, E1 || '/../' || E2 || '/x.jpg'), '23514', 'path traversal rejected');
  perform th.fails(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 5, array[%L])$q$, p5, E1, E1 || '/' || gen_random_uuid() || '.svg'), '23514', 'svg photo rejected');
  perform th.eq(th.affected(format($q$insert into public.reviews (product_id, user_id, rating, image_paths) values (%L, %L, 5, array[%L])$q$, p5, E1, E1 || '/' || gen_random_uuid() || '.png')), '1', 'own-folder uuid .png accepted');
  perform th.become(null, 'postgres');
end $$;

do $$
declare E2 uuid := '00000000-0000-0000-0000-0000000000e2'; E3 uuid := '00000000-0000-0000-0000-0000000000e3';
begin
  raise notice '--- review photo upload quota';
  insert into storage.objects (bucket_id, name) select 'review-images', E2 || '/' || gen_random_uuid() || '.jpg' from generate_series(1, 29);
  perform th.become(E2, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('review-images', E2 || '/' || gen_random_uuid() || '.jpg');         -- the 30th is allowed
  perform th.fails(format($q$insert into storage.objects (bucket_id, name) values ('review-images', %L)$q$, E2 || '/' || gen_random_uuid() || '.jpg'), '42501', '31st review photo refused (quota 30 per customer)');
  perform th.become(E3, 'authenticated');
  insert into storage.objects (bucket_id, name) values ('review-images', E3 || '/' || gen_random_uuid() || '.jpg');         -- other customers unaffected
  perform th.become(null, 'anon');
  perform th.fails(format($q$select public.review_image_count(%L)$q$, E2), '42501', 'anon cannot call review_image_count');
  perform th.become(null, 'postgres');
end $$;

do $$
declare p5 uuid; r jsonb; i int;
        items jsonb;
begin
  raise notice '--- throttles (orders / bookings)';
  select id into p5 from public.products where sku = 'P5-001';
  items := jsonb_build_array(jsonb_build_object('product_id', p5, 'quantity', 1));
  perform th.become(null, 'anon');
  for i in 1..5 loop
    r := public.place_order(items, 'Spam Test', '9833333333', 'shop_pickup');
  end loop;
  perform th.fails(format($q$select public.place_order(%L::jsonb,'Spam Test','9833333333','shop_pickup')$q$, items), 'Too many orders', '6th order from the same number within an hour refused');
  r := public.place_order(items, 'Other Person', '9833333334', 'shop_pickup');
  perform th.eq(left(r ->> 'order_number', 3), 'RK-', 'a different number can still order');
  perform th.become(null, 'postgres');
  perform th.eq((select count(*)::text from public.orders where customer_phone = '9833333333'), '5', 'refused order left no partial row');
  update public.orders set created_at = now() - interval '2 hours' where customer_phone = '9833333333';
  perform th.become(null, 'anon');
  r := public.place_order(items, 'Spam Test', '9833333333', 'shop_pickup');
  perform th.eq(left(r ->> 'order_number', 3), 'RK-', 'throttle window is one hour (old orders do not count)');

  for i in 1..5 loop
    insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('Spam Booker', '9844444444', 'repair', 'Repair');
  end loop;
  perform th.fails($q$insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('Spam Booker', '9844444444', 'repair', 'Repair')$q$, 'Too many booking', '6th booking from the same number within an hour refused');
  insert into public.service_bookings (customer_name, customer_phone, service_key, service_title) values ('Real Person', '9844444445', 'forms', 'Forms');
  perform th.become(null, 'postgres');
end $$;

do $$
declare r record; E1 uuid := '00000000-0000-0000-0000-0000000000e1';
begin
  raise notice '--- discount_pct + category_counts';
  perform th.eq((select discount_pct::text from public.products where sku = 'P5-001'), '20', 'discount_pct = (500-400)/500 = 20');
  perform th.eq((select discount_pct::text from public.products where sku = 'P5-002'), '0', 'discount_pct is 0 when price = MRP');
  perform th.eq((select discount_pct::text from public.products where sku = 'P4-001'), '25', 'discount_pct = (120-90)/120 = 25');
  perform th.fails($q$update public.products set discount_pct = 99 where sku = 'P5-001'$q$, '428C9', 'discount_pct cannot be written (generated)');
  update public.products set price = 250 where sku = 'P5-001';
  perform th.eq((select discount_pct::text from public.products where sku = 'P5-001'), '50', 'discount_pct follows price changes');

  perform th.become(null, 'anon');
  perform th.eq((select n::text from public.category_counts() where category_id = (select id from public.categories where slug = 'earbuds-neckbands')), '1', 'category_counts counts published products only (hidden one excluded)');
  perform th.eq(th.n('select 1 from public.category_counts()'), (select count(distinct category_id)::text from public.products where is_published), 'one row per category that has published products');
  perform th.become(null, 'postgres');
end $$;
