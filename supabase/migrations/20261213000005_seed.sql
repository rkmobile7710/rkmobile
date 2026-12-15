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
