// Phase 4B: admin management pages. Every write is recorded, so each test proves the right database call is still sent.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase4b.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createRequire } from 'node:module'
import { handle, adminSession, HOST, products, categories } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = path.resolve('dist-e2e')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]))
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html')
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(4178, r))
const BASE = 'http://localhost:4178'
fs.mkdirSync('tests/e2e/shots', { recursive: true })

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const DAY = 864e5
const mkOrder = (i, status, paid, ageDays, name) => ({ id: id(8000 + i), order_number: `RK-B-${i}`, customer_name: name, customer_phone: '9876543210', delivery_address: i % 2 ? '12 Main Road' : null,
  city: 'Ghazipur', state: 'Uttar Pradesh', pincode: '233001', payment_method: i % 2 ? 'cod' : 'shop_pickup', payment_status: paid, status, created_at: new Date(Date.now() - ageDays * DAY).toISOString(),
  notes: i === 1 ? 'Please call before delivery' : '', subtotal: 1000, discount_total: 100, total: 900, order_items: [{ id: id(9000 + i), product_id: id(1), product_name: 'Test Product 1', quantity: 2, unit_price: 450, unit_mrp: 500 }] })
const orders = [mkOrder(1, 'pending', 'unpaid', 0, 'Asha Verma'), mkOrder(2, 'confirmed', 'paid', 2, 'Bilal Khan'), mkOrder(3, 'delivered', 'paid', 20, 'Chitra Rao'),
  mkOrder(4, 'cancelled', 'refunded', 45, 'Dev Patel'), mkOrder(5, 'pending', 'unpaid', 1, 'Esha Gupta')]
const png = zlib.deflateSync(Buffer.from([0, 255, 0, 0, 255])) // placeholder bytes replaced below
const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const reviews = [
  { id: id(7100), product_id: id(1), products: { name: 'Test Product 1' }, customer_name: 'Farah', rating: 5, comment: 'Excellent phone, battery lasts two days.', is_verified: true, status: 'approved', created_at: new Date().toISOString(), image_paths: ['r/a.webp', 'r/b.webp'] },
  { id: id(7101), product_id: id(2), products: { name: 'Test Product 2' }, customer_name: 'Gopal', rating: 2, comment: 'Stopped charging after a week.', is_verified: false, status: 'hidden', created_at: new Date().toISOString(), image_paths: [] },
  { id: id(7102), product_id: id(3), products: { name: 'Test Product 3' }, customer_name: 'Hina', rating: 4, comment: '', is_verified: true, status: 'approved', created_at: new Date().toISOString(), image_paths: [] },
]

const fails = [], passes = []
const ok = (c, m) => (c ? passes : fails).push(m)
const browser = await chromium.launch()

async function open(w, h, url, { session = adminSession(), bookings } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  if (session) await ctx.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), session)
  const page = await ctx.newPage()
  const writes = []
  page.writes = writes
  await page.route(`${HOST}/**`, (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method()
    const reply = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' }, body: JSON.stringify(body) })
    if (m === 'OPTIONS') return handle(route)
    if (u.pathname.startsWith('/storage/v1/object/') && m !== 'GET') { writes.push({ m, p: u.pathname, body: null }); return reply(200, { Key: 'x' }) }
    if (u.pathname === '/rest/v1/rpc/admin_adjust_stock') { writes.push({ m, p: u.pathname, body: JSON.parse(req.postData() || '{}') }); return reply(200, 25) }
    if (u.pathname.startsWith('/rest/v1/') && m !== 'GET' && m !== 'HEAD') {
      writes.push({ m, p: u.pathname.replace('/rest/v1/', ''), q: u.search, body: req.postData() ? JSON.parse(req.postData()) : null })
      return (req.headers().accept || '').includes('vnd.pgrst.object') ? reply(200, { id: id(1) }) : reply(200, [{ id: id(1) }])
    }
    if (m === 'GET' && u.pathname === '/rest/v1/orders') return reply(200, orders)
    if (m === 'GET' && u.pathname === '/rest/v1/reviews') return reply(200, reviews)
    if (u.pathname.startsWith('/storage/v1/object/public/r/') ) return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: tinyPng })
    return handle(route)
  })
  page.on('pageerror', (e) => fails.push(`pageerror ${url}: ${e.message}`))
  page.on('console', (c) => { if (['error', 'warning'].includes(c.type()) && !/ERR_|DevTools|Failed to load resource/.test(c.text())) fails.push(`console ${c.type()} ${url}: ${c.text().slice(0, 160)}`) })
  await page.goto(BASE + url, { waitUntil: 'networkidle' })
  return page
}
const text = async (l) => (await l.innerText()).replace(/\s+/g, ' ')
const rows = (p) => p.locator('tbody tr')
const toast = (p, re = /./) => p.locator('[role=status],[role=alert]').filter({ hasText: re }).last()
const wrote = (p, m, re) => p.writes.filter((w) => w.m === m && re.test(w.p))
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
const settle = (p) => p.waitForTimeout(250)

// ---------------- auth ----------------
for (const r of ['products', 'categories', 'orders', 'reviews', 'banners', 'bookings', 'settings', 'profile']) {
  const p = await open(1280, 800, `/admin/${r}`, { session: null })
  ok(p.url().endsWith('/admin/login'), `auth: signed-out visitor is sent to login from /admin/${r}`)
  await p.context().close()
}

// ---------------- products ----------------
{
  const p = await open(1440, 900, '/admin/products')
  ok((await rows(p).count()) === 20, 'products: first page lists 20 rows')
  ok((await p.locator('tbody img').count()) > 0, 'products: image previews render')
  const strip = await text(p.locator('main'))
  ok(strip.includes('All products 30') && strip.includes('Out of stock 1') && strip.includes('Low stock 1'), 'products: summary counts come from real data')
  await p.screenshot({ path: 'tests/e2e/shots/b-products-1440.png', fullPage: true })

  await p.getByLabel('Search products').fill('SKU-7')
  await settle(p)
  ok((await rows(p).count()) === 1 && /SKU-7\b/.test(await text(rows(p).first())), 'products: search by SKU')
  await p.getByRole('button', { name: 'Clear search' }).click()
  ok((await rows(p).count()) === 20, 'products: clear search button')
  await p.getByLabel('Filter by status').selectOption('draft'); ok((await rows(p).count()) === 1, 'products: draft filter = 1')
  await p.getByLabel('Filter by status').selectOption('featured'); ok((await rows(p).count()) === 5, 'products: featured filter = 5')
  await p.getByLabel('Filter by status').selectOption('')
  await p.getByLabel('Filter by stock').selectOption('out'); ok((await rows(p).count()) === 1, 'products: out-of-stock filter')
  await p.getByLabel('Filter by stock').selectOption('low'); ok((await rows(p).count()) === 1, 'products: low-stock filter')
  await p.getByLabel('Filter by stock').selectOption('')
  await p.getByLabel('Filter by category').selectOption(categories[0].id); ok((await rows(p).count()) === 4, 'products: category filter')
  await p.getByLabel('Filter by category').selectOption('')
  await p.getByLabel('Search products').fill('zzzz'); await settle(p)
  ok(/No products match/.test(await text(p.locator('main'))) && (await p.getByRole('button', { name: 'Clear filters' }).count()) === 1, 'products: empty state with Clear filters')
  await p.getByRole('button', { name: 'Clear filters' }).click()
  await p.getByLabel('Sort products').selectOption('price-desc'); await settle(p)
  ok(/Test Product 30/.test(await text(rows(p).first())), 'products: sort by price high to low')
  await p.getByLabel('Sort products').selectOption('new')

  // publish toggle
  await p.getByRole('switch', { name: /^Publish Test Product 1 / }).first().click(); await settle(p)
  const pub = wrote(p, 'PATCH', /^products$/)
  ok(pub.length === 1 && pub[0].body.is_published === false && /id=eq\./.test(pub[0].q), 'products: publish toggle sends is_published=false')
  ok(/Product unpublished/.test(await text(toast(p))), 'products: toast after toggle')

  // add: validation
  await p.getByRole('button', { name: 'Add Product' }).first().click()
  const dlg = p.getByRole('dialog', { name: 'Add Product' })
  await dlg.getByRole('button', { name: 'Add product' }).click()
  const er = await text(dlg)
  ok(['at least 3 characters', 'Select a category', 'price above 0', 'MRP must', 'whole number', 'SKU is required'].every((m) => er.includes(m)), 'products form: validation messages for every required field')
  ok((await dlg.locator('[aria-invalid=true]').count()) >= 5, 'products form: invalid fields are flagged (aria-invalid)')
  ok((await toast(p, /Please fix the highlighted fields/).count()) === 1, 'products form: error toast')
  // duplicate SKU
  await dlg.getByLabel('Product name *').fill('New Phone'); await dlg.getByLabel('Category *').selectOption(categories[1].id)
  await dlg.getByLabel('Selling price (₹) *').fill('1000'); await dlg.getByLabel('MRP (₹) *').fill('1250'); await dlg.getByLabel('Stock quantity *').fill('3'); await dlg.getByLabel('SKU *').fill('sku-1')
  ok(/20% off/.test(await text(dlg.getByTestId('discount-preview'))), 'products form: live discount preview (20% off)')
  await dlg.getByRole('button', { name: 'Add product' }).click()
  ok(/already exists/.test(await text(dlg)), 'products form: duplicate SKU rejected')
  ok(wrote(p, 'POST', /^products$/).length === 0, 'products form: nothing saved while invalid')
  // image + save
  await dlg.getByLabel('SKU *').fill('NEW-1')
  await dlg.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: tinyPng })
  ok((await dlg.getByAltText('photo.png').count()) === 1, 'products form: image preview after choosing a file')
  await settle(p); await p.screenshot({ path: 'tests/e2e/shots/b-product-form-1440.png' })
  await dlg.getByRole('button', { name: 'Add product' }).click(); await settle(p); await settle(p)
  const add = wrote(p, 'POST', /^products$/)
  ok(add.length === 1 && add[0].body.name === 'New Phone' && add[0].body.price === 1000 && add[0].body.mrp === 1250 && add[0].body.stock === 3 && add[0].body.sku === 'NEW-1' && add[0].body.category_id === categories[1].id && add[0].body.is_published === true, 'products form: POST carries the exact fields')
  ok(wrote(p, 'POST', /storage/).length === 1 && wrote(p, 'POST', /^product_images$/).length === 1, 'products form: image uploaded and linked')
  ok((await p.getByRole('dialog').count()) === 0, 'products form: closes after save')
  ok(/Product added/.test(await text(toast(p))), 'products form: success toast')

  // discard dialog
  await p.getByRole('button', { name: 'Add Product' }).first().click()
  await p.getByRole('dialog', { name: 'Add Product' }).getByLabel('Product name *').fill('Draft only')
  await p.getByRole('dialog', { name: 'Add Product' }).getByRole('button', { name: 'Cancel' }).click()
  ok((await p.getByRole('dialog', { name: 'Discard changes?' }).count()) === 1, 'products form: unsaved changes ask before closing')
  await p.getByRole('dialog', { name: 'Discard changes?' }).getByRole('button', { name: 'Cancel' }).click()
  ok((await p.getByRole('dialog', { name: 'Add Product' }).count()) === 1, 'products form: Cancel on the prompt keeps the form')
  await p.getByRole('dialog', { name: 'Add Product' }).getByRole('button', { name: 'Cancel' }).click()
  await p.getByRole('button', { name: 'Discard' }).click()
  ok((await p.getByRole('dialog').count()) === 0, 'products form: Discard closes')
  await p.getByRole('button', { name: 'Add Product' }).first().click()
  await p.getByRole('dialog', { name: 'Add Product' }).getByRole('button', { name: 'Cancel' }).click()
  ok((await p.getByRole('dialog').count()) === 0, 'products form: pristine form closes without a prompt')

  // edit
  await p.getByRole('button', { name: /^Edit Test Product 2 / }).click()
  const ed = p.getByRole('dialog', { name: 'Edit Product' })
  ok((await ed.getByLabel('SKU *').inputValue()) === 'SKU-2', 'edit form: loads existing values')
  await ed.getByLabel('Stock quantity *').fill('9'); await ed.getByRole('button', { name: 'Save changes' }).click(); await settle(p)
  const upd = wrote(p, 'PATCH', /^products$/).slice(-1)[0]
  ok(upd.body.stock === 9 && /id=eq\./.test(upd.q) && upd.body.sku === 'SKU-2', 'edit form: PATCH with changed stock')

  // delete
  await p.getByRole('button', { name: /^Delete Test Product 3 / }).click()
  const dd = p.getByRole('dialog', { name: 'Delete product?' })
  ok(/Test Product 3/.test(await text(dd)), 'delete modal: names the product')
  await dd.getByRole('button', { name: 'Cancel' }).click(); await settle(p)
  ok(wrote(p, 'DELETE', /^products$/).length === 0, 'delete modal: Cancel deletes nothing')
  await p.getByRole('button', { name: /^Delete Test Product 3 / }).click()
  await p.getByRole('button', { name: 'Delete product' }).click(); await settle(p)
  ok(wrote(p, 'DELETE', /^products$/).length === 1, 'delete modal: confirm sends DELETE')
  ok(/Product deleted/.test(await text(toast(p))), 'delete modal: toast')
  await p.context().close()
}
{ // ?new=1 deep link (dashboard quick action) still opens the form
  const p = await open(1280, 800, '/admin/products?new=1')
  ok((await p.getByRole('dialog', { name: 'Add Product' }).count()) === 1, 'products: ?new=1 opens Add Product')
  await p.context().close()
}

// ---------------- categories ----------------
{
  const p = await open(1440, 900, '/admin/categories')
  ok((await p.getByTestId('category-card').count()) === 9, 'categories: one card per category')
  const first = await text(p.getByTestId('category-card').first())
  ok(first.includes('Smartphones') && /4 products/.test(first), 'categories: product count shown')
  await p.screenshot({ path: 'tests/e2e/shots/b-categories-1440.png', fullPage: true })
  await p.getByRole('switch', { name: /Show Smartphones/ }).click(); await settle(p)
  ok(wrote(p, 'PATCH', /^categories$/).slice(-1)[0]?.body.is_visible === false, 'categories: visibility toggle PATCH')
  await p.getByRole('button', { name: 'Add Category' }).first().click()
  const d = p.getByRole('dialog', { name: 'Add Category' })
  await d.getByRole('button', { name: 'Save' }).click()
  ok(/at least 2 characters/.test(await text(d)), 'category form: validation')
  await d.getByLabel('Category name *').fill('smartphones'); await d.getByRole('button', { name: 'Save' }).click()
  ok(/already exists/.test(await text(d)), 'category form: duplicate name rejected')
  await d.getByLabel('Category name *').fill('Tablets')
  ok(/Tablets/.test(await text(d)), 'category form: live preview shows the name')
  await d.locator('input[type=file]').setInputFiles({ name: 'cat.png', mimeType: 'image/png', buffer: tinyPng })
  ok((await d.getByAltText('cat.png').count()) === 1, 'category form: image preview')
  await d.getByRole('button', { name: 'Save' }).click(); await settle(p); await settle(p)
  const post = wrote(p, 'POST', /^categories$/)
  ok(post.length === 1 && post[0].body.name === 'Tablets' && post[0].body.sort_order === 9 && post[0].body.image_path, 'category form: POST with name, order, image')
  await p.getByRole('button', { name: 'Edit Chargers' }).click()
  await p.getByRole('dialog', { name: 'Edit Category' }).getByLabel('Category name *').fill('Chargers Plus')
  await p.getByRole('dialog', { name: 'Edit Category' }).getByRole('button', { name: 'Save' }).click(); await settle(p)
  ok(wrote(p, 'PATCH', /^categories$/).slice(-1)[0]?.body.name === 'Chargers Plus', 'category edit: PATCH name')
  await p.getByRole('button', { name: 'Delete Smartphones' }).click()
  ok(/4 products still use/.test(await text(p.getByRole('dialog', { name: 'Delete category?' }))), 'category delete: warns when products use it')
  await p.getByRole('button', { name: 'Delete category' }).click(); await settle(p)
  ok(wrote(p, 'DELETE', /^categories$/).length === 0 && /Cannot delete/.test(await text(toast(p))), 'category delete: still blocked while products use it')
  await p.context().close()
}

// ---------------- orders ----------------
{
  const p = await open(1440, 900, '/admin/orders')
  ok((await rows(p).count()) === 5, 'orders: five rows')
  ok((await text(p.locator('main'))).includes('Pending 2'), 'orders: status tab shows count')
  await p.screenshot({ path: 'tests/e2e/shots/b-orders-1440.png', fullPage: true })
  await p.getByRole('button', { name: /^Pending/ }).click(); ok((await rows(p).count()) === 2, 'orders: status tab filters')
  ok((await p.getByRole('button', { name: /^Pending/ }).getAttribute('aria-pressed')) === 'true', 'orders: active tab marked')
  await p.getByRole('button', { name: /^All/ }).click()
  await p.getByLabel('Search orders').fill('bilal'); await settle(p); ok((await rows(p).count()) === 1, 'orders: search by customer')
  await p.getByLabel('Search orders').fill('')
  await p.getByLabel('Filter by payment status').selectOption('paid'); ok((await rows(p).count()) === 2, 'orders: payment filter')
  await p.getByLabel('Filter by payment status').selectOption('')
  await p.getByLabel('Filter by date').selectOption('today'); ok((await rows(p).count()) === 1, 'orders: date filter today')
  await p.getByLabel('Filter by date').selectOption('7'); ok((await rows(p).count()) === 3, 'orders: date filter 7 days')
  await p.getByLabel('Filter by date').selectOption('')
  await p.getByLabel('Search orders').fill('zzz'); await settle(p)
  ok(/No orders match/.test(await text(p.locator('main'))), 'orders: empty state')
  await p.getByRole('button', { name: 'Clear filters' }).click()

  await p.getByRole('button', { name: 'View order RK-B-1' }).click()
  const d = p.getByRole('dialog', { name: 'Order RK-B-1' })
  const t = await text(d)
  ok(t.includes('Asha Verma') && t.includes('9876543210') && t.includes('Please call before delivery') && t.includes('Test Product 1') && t.includes('₹900'), 'order modal: customer, note, items, total')
  ok((await d.getByRole('list', { name: 'Order progress' }).count()) === 1, 'order modal: progress tracker')
  await settle(p); await p.screenshot({ path: 'tests/e2e/shots/b-order-modal-1440.png' })
  await d.getByLabel('Payment status').selectOption('paid'); await settle(p)
  ok(wrote(p, 'PATCH', /^orders$/).slice(-1)[0]?.body.payment_status === 'paid', 'order modal: payment status PATCH')
  const upd = d.getByRole('button', { name: 'Update', exact: true })
  ok(await upd.isDisabled(), 'order modal: Update disabled until the status changes')
  await d.getByLabel('Update status').selectOption('Confirmed'); await upd.click(); await settle(p)
  ok(wrote(p, 'PATCH', /^orders$/).slice(-1)[0]?.body.status === 'confirmed', 'order modal: status PATCH confirmed')
  ok(/marked Confirmed/.test(await text(toast(p))), 'order modal: toast')
  await p.getByRole('button', { name: 'View order RK-B-5' }).click()
  const d2 = p.getByRole('dialog', { name: 'Order RK-B-5' })
  await d2.getByLabel('Update status').selectOption('Cancelled'); await d2.getByRole('button', { name: 'Update', exact: true }).click()
  ok((await p.getByRole('dialog', { name: 'Cancel this order?' }).count()) === 1, 'order modal: cancelling asks to confirm')
  const before = wrote(p, 'PATCH', /^orders$/).length
  await p.getByRole('dialog', { name: 'Cancel this order?' }).getByRole('button', { name: 'Cancel', exact: true }).click(); await settle(p)
  ok(wrote(p, 'PATCH', /^orders$/).length === before, 'order modal: backing out sends nothing')
  await d2.getByRole('button', { name: 'Update', exact: true }).click()
  await p.getByRole('button', { name: 'Cancel order' }).click(); await settle(p)
  ok(wrote(p, 'PATCH', /^orders$/).slice(-1)[0]?.body.status === 'cancelled', 'order modal: confirmed cancel PATCH')
  await p.getByRole('button', { name: 'View order RK-B-4' }).click()
  ok(/This order was cancelled/.test(await text(p.getByRole('dialog', { name: 'Order RK-B-4' }))), 'order modal: cancelled order shows notice')
  await p.context().close()
}

// ---------------- reviews ----------------
{
  const p = await open(1440, 900, '/admin/reviews')
  ok((await p.locator('article, .shadow-card').filter({ hasText: /Verified purchase|Gopal/ }).count()) >= 3, 'reviews: all reviews listed')
  const m = await text(p.locator('main'))
  ok(m.includes('Average rating 3.7') && m.includes('Approved 2') && m.includes('Hidden 1'), 'reviews: summary from real data (avg 3.7)')
  ok((await p.getByAltText('Customer upload').count()) === 2, 'reviews: photo previews')
  await p.screenshot({ path: 'tests/e2e/shots/b-reviews-1440.png', fullPage: true })
  await p.getByRole('button', { name: /^Hidden/ }).click(); ok(/Gopal/.test(await text(p.locator('main'))) && !/Farah/.test(await text(p.locator('main'))), 'reviews: status tab')
  await p.getByRole('button', { name: /^All/ }).click()
  await p.getByLabel('Filter by rating').selectOption('4'); ok(/Hina/.test(await text(p.locator('main'))) && !/Farah/.test(await text(p.locator('main'))), 'reviews: rating filter')
  await p.getByLabel('Filter by rating').selectOption('')
  await p.getByLabel('Search reviews').fill('battery'); await settle(p); ok(/Farah/.test(await text(p.locator('main'))) && !/Gopal/.test(await text(p.locator('main'))), 'reviews: search text')
  await p.getByLabel('Search reviews').fill('')
  await p.getByRole('button', { name: 'Open customer photo 1' }).click()
  ok((await p.getByRole('dialog', { name: 'Customer photo' }).count()) === 1, 'reviews: photo opens large')
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: 'View details' }).first().click()
  ok((await p.getByRole('dialog', { name: 'Review details' }).count()) === 1, 'reviews: details modal')
  await p.getByRole('dialog', { name: 'Review details' }).getByRole('button', { name: 'Hide' }).click(); await settle(p)
  let rv = wrote(p, 'PATCH', /^reviews$/).slice(-1)[0]
  ok(rv?.body.status === 'hidden', 'reviews: Hide PATCH')
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: 'Approve', exact: true }).first().click(); await settle(p)
  rv = wrote(p, 'PATCH', /^reviews$/).slice(-1)[0]
  ok(rv?.body.status === 'approved', 'reviews: Approve PATCH')
  await p.getByRole('button', { name: 'Delete review' }).first().click()
  await p.getByRole('dialog', { name: 'Delete review?' }).getByRole('button', { name: 'Cancel' }).click()
  ok(wrote(p, 'DELETE', /^reviews$/).length === 0, 'reviews: delete Cancel')
  await p.getByRole('button', { name: 'Delete review' }).first().click()
  await p.getByRole('button', { name: 'Delete review', exact: false }).filter({ hasText: 'Delete review' }).click(); await settle(p)
  ok(wrote(p, 'DELETE', /^reviews$/).length === 1, 'reviews: delete confirm sends DELETE')
  await p.context().close()
}

// ---------------- banners / bookings / settings / inventory / profile ----------------
{
  const p = await open(1440, 900, '/admin/banners')
  await p.screenshot({ path: 'tests/e2e/shots/b-banners-1440.png', fullPage: true })
  await p.getByRole('button', { name: 'Add Banner' }).first().click()
  const d = p.getByRole('dialog', { name: 'Add Banner' })
  await d.getByLabel('Title *').fill('ab'); await d.getByLabel('Button link *').fill('products'); await d.getByRole('button', { name: 'Save' }).click()
  ok(/at least 3 characters/.test(await text(d)) && /path like/.test(await text(d)), 'banner form: validation')
  await d.getByLabel('Title *').fill('Diwali Offer'); await d.getByLabel('Button link *').fill('/products')
  ok(/Diwali Offer/.test(await text(d)), 'banner form: live preview')
  await d.getByRole('button', { name: 'Save' }).click(); await settle(p)
  const b = wrote(p, 'POST', /^banners$/)[0]
  ok(b?.body.title === 'Diwali Offer' && b.body.link_url === '/products' && b.body.is_active === true, 'banner form: POST')
  await p.getByRole('switch', { name: 'Visible' }).first().click(); await settle(p)
  ok(wrote(p, 'PATCH', /^banners$/).slice(-1)[0]?.body.is_active === false, 'banner: visibility PATCH')
  await p.getByRole('button', { name: 'Delete Big Sale' }).click(); await p.getByRole('button', { name: 'Delete banner' }).click(); await settle(p)
  ok(wrote(p, 'DELETE', /^banners$/).length === 1, 'banner: delete')
  await p.context().close()
}
{
  const p = await open(1440, 900, '/admin/bookings')
  ok((await p.getByTestId('booking-row').count()) === 3, 'bookings: rows')
  await p.getByLabel(/^Status of booking/).first().selectOption('contacted'); await settle(p)
  ok(wrote(p, 'PATCH', /^service_bookings$/).slice(-1)[0]?.body.status === 'contacted', 'bookings: status PATCH')
  await p.getByLabel('Search bookings').fill('zzz'); await settle(p); ok(/No bookings match/.test(await text(p.locator('main'))), 'bookings: empty state')
  await p.getByLabel('Search bookings').fill('')
  await p.getByRole('button', { name: /^Delete booking/ }).first().click(); await p.getByRole('button', { name: 'Delete booking', exact: true }).last().click(); await settle(p)
  ok(wrote(p, 'DELETE', /^service_bookings$/).length === 1, 'bookings: delete')
  await p.screenshot({ path: 'tests/e2e/shots/b-bookings-1440.png', fullPage: true })
  await p.context().close()
}
{
  const p = await open(1440, 900, '/admin/settings')
  await p.getByLabel('Shop name *').fill('X'); await p.getByLabel('Phone number').fill('123'); await p.getByLabel('Facebook link').fill('http://x')
  ok(/unsaved/.test(await text(p.locator('main'))), 'settings: shows unsaved state')
  await p.getByRole('button', { name: 'Save settings' }).click()
  const m = await text(p.locator('main'))
  ok(/Shop name is required/.test(m) && /valid 10-digit/.test(m) && /https:\/\//.test(m), 'settings: validation messages')
  ok(wrote(p, 'PATCH', /^shop_settings$/).length === 0, 'settings: invalid form saves nothing')
  await p.getByRole('button', { name: 'Reset' }).click()
  ok((await p.getByLabel('Shop name *').inputValue()) === 'RK MOBILE', 'settings: Reset restores')
  await p.getByLabel('Shop name *').fill('RK MOBILE Store'); await p.getByRole('button', { name: 'Save settings' }).click(); await settle(p)
  const s = wrote(p, 'PATCH', /^shop_settings$/)[0]
  ok(s?.body.shop_name === 'RK MOBILE Store' && s.body.cod_enabled === true, 'settings: PATCH')
  await p.screenshot({ path: 'tests/e2e/shots/b-settings-1440.png', fullPage: true })
  await p.context().close()
}
{
  const p = await open(1440, 900, '/admin/inventory')
  await p.getByRole('button', { name: /^Add stock to/ }).first().click(); await settle(p)
  ok(wrote(p, 'POST', /admin_adjust_stock/).length === 1 && wrote(p, 'POST', /admin_adjust_stock/)[0].body.p_delta === 1, 'inventory: add stock RPC')
  await p.getByLabel(/^Set exact stock for/).first().fill('40'); await p.getByRole('button', { name: 'Set', exact: true }).first().click(); await settle(p)
  ok(wrote(p, 'PATCH', /^products$/).slice(-1)[0]?.body.stock === 40, 'inventory: set exact stock PATCH')
  ok(/Low stock/.test(await text(p.locator('main'))) && (await p.getByTestId('low-stock-banner').count()) === 1, 'inventory: low stock pill and banner')
  await p.screenshot({ path: 'tests/e2e/shots/b-inventory-1440.png', fullPage: true })
  await p.context().close()
}
{
  const p = await open(1440, 900, '/admin/dashboard')
  await p.getByRole('button', { name: 'Account menu' }).click()
  await p.getByRole('link', { name: 'My profile' }).click(); await p.waitForURL(/admin\/profile/); await p.getByRole('heading', { name: 'My Profile' }).waitFor()
  ok(/admin@example.com/.test(await text(p.locator('main'))) && /Administrator/.test(await text(p.locator('main'))), 'profile: shows email and role')
  ok((await p.getByLabel('Full name *').inputValue()) === 'Test Admin', 'profile: loads name')
  ok(await p.getByRole('button', { name: 'Save changes' }).isDisabled(), 'profile: Save disabled until a change')
  await p.getByLabel('Mobile number').fill('123'); await p.getByRole('button', { name: 'Save changes' }).click()
  ok(/valid 10-digit/.test(await text(p.locator('main'))), 'profile: validation')
  await p.getByLabel('Mobile number').fill('9876543210'); await p.getByRole('button', { name: 'Save changes' }).click(); await settle(p)
  const w = wrote(p, 'PATCH', /^profiles$/)[0]
  ok(w?.body.phone === '9876543210' && w.body.full_name === 'Test Admin' && !('role' in w.body), 'profile: PATCH sends only name and phone (never role)')
  await p.screenshot({ path: 'tests/e2e/shots/b-profile-1440.png' })
  await p.context().close()
}

// ---------------- error toast + loading state ----------------
{
  const p = await open(1440, 900, '/admin/products')
  await p.route(`${HOST}/rest/v1/products*`, (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'new row violates row-level security policy' }) }) : r.fallback()))
  await p.getByRole('switch', { name: /^Publish Test Product 1 / }).first().click(); await settle(p)
  ok((await p.locator('[role=alert]').filter({ hasText: /./ }).count()) >= 1, 'errors: failed action shows an error toast')
  await p.getByRole('button', { name: 'Dismiss message' }).click()
  ok((await p.getByRole('button', { name: 'Dismiss message' }).count()) === 0, 'toast: can be dismissed')
  await p.context().close()
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await ctx.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), adminSession())
  const p = await ctx.newPage()
  await p.route(`${HOST}/**`, async (r) => { if (new URL(r.request().url()).pathname === '/rest/v1/products') await new Promise((x) => setTimeout(x, 1200)); return handle(r) })
  await p.goto(BASE + '/admin/products')
  await p.waitForSelector('[role=status][aria-label=Loading]', { timeout: 4000 }).then(() => ok(true, 'loading: skeleton shown while data loads'), () => ok(false, 'loading: skeleton shown while data loads'))
  await ctx.close()
}

// ---------------- responsive: no overflow, modals fit ----------------
const routes = ['products', 'categories', 'orders', 'reviews', 'banners', 'bookings', 'settings', 'inventory', 'profile']
for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1920, 1080]]) {
  for (const r of routes) {
    const p = await open(w, h, `/admin/${r}`)
    ok(!(await overflow(p)), `${w}px /admin/${r}: no horizontal overflow`)
    if (w === 360 && ['products', 'orders', 'categories', 'reviews'].includes(r)) await p.screenshot({ path: `tests/e2e/shots/b-${r}-360.png`, fullPage: true })
    await p.context().close()
  }
  const p = await open(w, h, '/admin/products')
  await p.getByRole('button', { name: 'Add Product' }).first().click()
  const box = await p.getByRole('dialog', { name: 'Add Product' }).boundingBox()
  const foot = await p.getByRole('dialog', { name: 'Add Product' }).getByRole('button', { name: 'Add product' }).boundingBox()
  ok(box.x >= 0 && box.x + box.width <= w + 1 && foot.y + foot.height <= h + 1, `${w}px: product form fits and Save stays on screen`)
  if (w === 360) { await settle(p); await p.screenshot({ path: 'tests/e2e/shots/b-product-form-360.png' }) }
  await p.context().close()
  const o = await open(w, h, '/admin/orders')
  await o.getByRole('button', { name: 'View order RK-B-1' }).click()
  const ob = await o.getByRole('dialog', { name: 'Order RK-B-1' }).boundingBox()
  ok(ob.x >= 0 && ob.x + ob.width <= w + 1 && !(await overflow(o)), `${w}px: order modal fits`)
  if (w === 360) { await settle(o); await o.screenshot({ path: 'tests/e2e/shots/b-order-modal-360.png' }) }
  await o.context().close()
}

await browser.close(); server.close()
for (const f of fails) console.log('  FAIL ' + f)
for (const m of passes) console.log('  ok  ' + m)
console.log(`\n${passes.length} passed, ${fails.length} failed`)
process.exit(fails.length ? 1 : 0)
