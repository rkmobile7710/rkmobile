# RK MOBILE: online shop + admin dashboard

A complete e-commerce website for a mobile shop (Ghazipur, Uttar Pradesh): customer storefront, separate admin dashboard, orders, inventory, reviews and service bookings.

**Stack:** React 18, Vite 5, Tailwind CSS, React Router, TanStack Query, Framer Motion (lazy), Supabase (Postgres, Auth, Storage, Row Level Security), Vercel (hosting + 3 small serverless functions for SEO).

## Features
**Customers:** browse with live search suggestions (recent searches, highlighted matches), category / price / brand / rating / stock / discount filters with live counts, active-filter chips, sorting, grid or list view, a mobile filter sheet, "Load More" (12 at a time) and Recently Viewed. The listing loads the published catalogue once (cached) and filters, sorts and searches it in the browser; every state lives in the URL so links and the back button work. Preferences (recent searches, recently viewed ids, grid/list) are kept in localStorage only · product pages with gallery, stock status, reviews · cart (saved on the device, live price/stock) · checkout (Cash on Delivery, Shop Pickup; WhatsApp confirmation) · order history with status · wishlist (synced to the account) · ratings and reviews with photos (verified-purchase badge) · service booking (repair, software, printing, forms, etc.) · WhatsApp chat button.

**Admin (`/admin`):** dashboard · products (images, specs, publish/feature) · categories · banners · orders (status workflow, payment status, WhatsApp to customer) · inventory (add/remove/set stock, low-stock warnings) · reviews moderation · bookings · shop settings (name, phone, WhatsApp, hours, COD on/off) · admin profile. Search, filters and sorting on every list; confirmation dialogs, toasts and loading/empty states throughout. Tables turn into cards on phones.

**Built-in protections:** prices and totals are calculated by the database (never trusted from the browser) · stock is deducted atomically when an order is confirmed, no overselling · order and booking rate limits · RLS on every table · customers only see their own orders · only admins can change products, orders, settings · uploads limited to JPG/PNG/WebP, 2 MB (photos are shrunk automatically in the browser) · security headers and a strict Content-Security-Policy.

## Quick start (local)
```bash
npm install
cp .env.example .env     # then fill the two values (see below)
npm run dev              # http://localhost:5173
```

## Environment variables
| Name | Where to get it | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase > Project Settings > API > Project URL | No (public) |
| `VITE_SUPABASE_ANON_KEY` | Same page > `anon` / publishable key | No (public, protected by RLS) |

**Never** put the `service_role` / secret key anywhere in this project or in Vercel. Every `VITE_*` value is visible to all visitors. `.env` is git-ignored; only `.env.example` (empty) is committed.

## Supabase setup
Full steps: [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md). Summary:
1. Create a project. Run `supabase/migrations/*.sql` in order (01 to 08), or paste `supabase/schema.sql` once on a fresh project.
2. Create the owner user (Authentication > Users > Add user, auto-confirm), then in the SQL editor:
   `update public.profiles set role='admin' where id=(select id from auth.users where email='owner@example.com');`
3. Authentication > URL Configuration: *Site URL* = your Vercel URL; add `http://localhost:5173` and your Vercel URL to Redirect URLs.
4. Recommended: minimum password length 8; leaked-password protection (paid plan).

## GitHub
```bash
git init && git add . && git commit -m "RK MOBILE"
git branch -M main
git remote add origin https://github.com/<your-user>/rk-mobile.git   # create an empty PRIVATE repo first
git push -u origin main
```
Check that `.env` is not in `git status` before the first commit.

## Deploy on Vercel
1. vercel.com > **Add New > Project** > import the GitHub repo.
2. Framework Preset: **Vite** (auto). Build command `npm run build`, output `dist` (already in `vercel.json`).
3. **Environment Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Production (and Preview).
4. Deploy. Then copy the production URL into Supabase > Authentication > URL Configuration (Site URL + Redirect URLs).
5. If you add a custom domain, update that Supabase setting again.

`vercel.json` also provides: single-page-app rewrites, `/sitemap.xml` and `/robots.txt` (generated from live products by `api/`), per-product Open Graph tags for `/products/:id`, security headers, 1-year cache for `/assets/*`.

## Production checklist (do after every deploy)
- [ ] Home loads; banner, categories, product sections show; no red errors in the browser console.
- [ ] `/products`: filters, sort, page 2 work. Open a product: price, stock, images correct.
- [ ] Add to cart, change quantity, checkout with Shop Pickup: order number shown; WhatsApp link opens.
- [ ] Log in as admin at `/admin/login`: the order is listed; set it to *Confirmed*: stock drops by the quantity.
- [ ] Cancel that order: stock is restored.
- [ ] Customer account: `/orders` shows only own orders. A logged-out visit to `/admin` redirects to login; a normal customer account cannot open `/admin`.
- [ ] Upload a large phone photo as a product image: it uploads and shows.
- [ ] Submit a review as a customer (needs a delivered order for the verified badge); hide it in admin.
- [ ] Book a service; see it in admin > Bookings.
- [ ] `https://YOUR-SITE/sitemap.xml` and `/robots.txt` open; share a product link in WhatsApp and check the preview.
- [ ] Open the site on a real phone.
- [ ] Set real shop phone, WhatsApp number and hours in admin > Settings.

## Tests
```bash
npm test          # 20 unit tests (cart maths, validation, SEO helpers)
npm run test:db   # ~228 database checks on a throw-away local Postgres (RLS, order flow, stock, throttles, reviews)
# browser smoke test, 6 screen sizes, against a mock backend:
# popup (Book Now) check: node tests/e2e/modal.mjs
VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/run.mjs
```
The browser test replaces Supabase with an in-memory mock, so it checks the interface (overflow, console errors, broken images, cart/checkout flow), not the real database. The database rules are covered by `test:db`.

## Project structure
```
src/pages, src/components    customer site          src/admin            admin dashboard
src/services                 all Supabase calls     src/lib              pure logic (cart, validation, seo)
src/context, src/hooks       state and data hooks   api/                 Vercel functions (sitemap, robots, product meta)
supabase/migrations          database (01..08)      supabase/tests       SQL test suite
tests/                       unit + browser tests   docs/                setup guide
```

## Known limits
- Online payment gateway is not connected (structure is ready: orders have payment method/status). Today: Shop Pickup and WhatsApp Order Confirmation.
- Order and sales figures in admin load the latest 500 records.
- Email confirmations use Supabase's built-in mailer (rate-limited): add SMTP before heavy sign-up traffic.
