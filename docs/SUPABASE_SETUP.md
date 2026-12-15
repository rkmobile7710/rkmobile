# RK MOBILE: Supabase setup

## 1. Create the project
1. Go to supabase.com, create a project (region: Mumbai / ap-south-1 is closest).
2. **Project Settings > API**: copy the **Project URL** and the **anon public** key.
   The `service_role` key must never be used in this app or in Vercel `VITE_*` variables.

## 2. Create the database
Open **SQL Editor** and run the files in `supabase/migrations/` **in order**
(or paste `supabase/schema.sql`, which is all eight joined):

| File | What it does |
|---|---|
| `..01_core_schema.sql` | 11 tables, constraints, indexes, triggers (slugs, ratings, stock workflow) |
| `..02_rls_policies.sql` | Privileges and Row Level Security for every table |
| `..03_storage.sql` | 4 storage buckets (2 MB, JPG/PNG/WebP only) and their policies |
| `..04_place_order.sql` | `place_order()` : the only way to create an order (prices come from the DB) |
| `..05_seed.sql` | Shop settings row and the 9 default categories (no demo products) |
| `..06_phase4_orders_reviews_stock.sql` | `orders.state`, `place_order()` with State, `review_summary()`, `admin_adjust_stock()` |
| `..07_phase5_hardening.sql` | Order/booking rate limits, review photo path + quota checks, banner link check, `discount_pct` column and indexes, `category_counts()` |
| `..08_function_search_path.sql` | Pins `search_path` on helper functions (security advisor) |

Run them once on a fresh project. Re-running 01 fails because the tables already exist; that is expected.
**Project that already ran earlier files?** Run only the ones you have not run yet, in order.

## 3. Create the admin account (no password is stored in code)
1. **Authentication > Users > Add user**: enter the owner's email and a strong password, tick "Auto Confirm User".
2. In **SQL Editor** run (with that email):
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'owner@example.com');
   ```
3. Log in at `/admin/login`. Customers who sign up on the website always get role `customer`;
   the role can only be changed from the SQL editor / dashboard, never from the website.

## 4. Auth settings
- **Authentication > Providers > Email**: enabled. If "Confirm email" is on, new customers must click the email link before logging in (the signup form tells them). For the first email volume Supabase's built-in mailer is rate-limited; add SMTP later.
- **Authentication > URL Configuration**: set *Site URL* to your Vercel URL and add `http://localhost:5173` to Redirect URLs.

## 5. Storage
Buckets are created by migration 03: `product-images`, `category-images`, `banners`, `review-images`.
- Public read (images are shown on the site by URL). Listing is not exposed.
- Upload / replace / delete in the first three: **admin only**.
- `review-images`: a signed-in customer can upload/delete only inside their own folder `<user-id>/`; admin can delete any.
- Size (2 MB) and type limits are enforced by the bucket itself, not only by the browser.

## 6. Run the app
```bash
cp .env.example .env        # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
Then: `/admin/login` > add categories/products/photos > they appear on `/` and `/products`.
Without the two env variables the app shows a "Backend not connected" page.

## 7. Deploy to Vercel
Add the same two variables under **Project Settings > Environment Variables**, deploy. `vercel.json` already rewrites all routes to `index.html`.

## How security works
- Every table has RLS enabled and starts with zero privileges. `public.is_admin()` (reads `profiles.role`) is used by all admin policies, so a customer calling the API directly is refused.
- Customers can read/modify only their own profile (name and phone only), orders, wishlist, bookings. Nobody can write `orders` directly; `place_order()` validates input and prices.
- Stock is deducted atomically (`UPDATE ... WHERE stock >= qty`) when an admin moves an order to Confirmed or later; cancelling restores it; if stock is short the status change is refused. Pending orders do not reserve stock.
- Reviews: name, "verified purchase" flag and status are set by the database, not the client. Verified = the user has a Delivered order containing the product.

## Tests
- `npm test`: unit tests for cart maths, checkout validation, WhatsApp messages and the payment-method registry (no network needed).
- `bash supabase/tests/run.sh` starts a throw-away local Postgres, applies the migrations on top of minimal `auth`/`storage` stand-ins, and runs ~100 checks (RLS per role, constraints, stock workflow, reviews, storage policies). Needs Postgres 16 binaries.

## Phase 4: customer shopping (what exists now)
| Area | Where |
|---|---|
| Cart (drawer): add/remove, quantity, MRP subtotal, discount, total, saved in the browser, stock-checked | `components/CartDrawer.jsx`, `context/ShopContext.jsx`, `lib/cart.js` |
| Checkout (guest or logged in): name, phone, address, city, state, PIN, notes; Cash on Delivery (admin switch in Settings), Shop Pickup, WhatsApp confirmation | `/checkout` |
| Order saved by `place_order()` (prices + stock checked by the database), unique order id `RK-YYMMDD-XXXX` | `services/orders.js` |
| Order confirmation with pre-filled WhatsApp message | `/order-success` |
| Customer order history and details with progress timeline | `/orders`, `/orders/:id` |
| Wishlist (saved to the account when logged in, device only for guests) | `/wishlist` |
| Reviews: stars, text, up to 3 photos, Verified purchase badge, exact average + distribution, admin hide/approve/delete | product page, `/admin/reviews` |
| Service booking saved to `service_bookings`, then optional WhatsApp | `/services`, admin `/admin/bookings` |
| Inventory: stock deducted atomically when admin confirms, restored on cancel, low-stock banner, atomic +/- adjust | `/admin/inventory`, `/admin/orders` |

**Payment gateway later:** everything about payment methods is in `src/services/payments.js` (the `online` entry is reserved and hidden). The database already has `payment_method`, `payment_status`, `payment_reference`. See the comment at the top of that file for the 3 steps.

**Guest orders:** a guest can place an order (it is saved) but cannot read it back later, because RLS only lets logged-in customers read their own orders. The guest sees the order id on the confirmation page and can send it on WhatsApp.

## Known limits
- The storefront loads all published products and filters in the browser; fine for a few thousand items, add server-side paging beyond that.

## 7. Recommended Auth hardening (Dashboard settings, cannot be done by SQL)
- **Authentication > Sign In / Providers > Email**: set *Minimum password length* to 8 or more.
- **Authentication > Attack Protection**: turn on *Leaked password protection* (needs the Pro plan; the app works without it).
- Optionally add a CAPTCHA (Turnstile / hCaptcha) there if you ever see spam sign-ups.
