// Browser smoke test: serves a production build with the same security headers as vercel.json,
// replaces Supabase with the in-memory mock, and checks every main page at six screen sizes.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e
//   node tests/e2e/run.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handle, adminSession, HOST, products, placed } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')

const dist = path.resolve('dist-e2e')
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))
const hdrs = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]))
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]))
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html')
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', ...hdrs }); fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(4173, r))
const BASE = 'http://localhost:4173'

const sizes = [['phone-360', 360, 740], ['phone-390', 390, 844], ['tablet-768', 768, 1024], ['laptop-1024', 1024, 768], ['desktop-1440', 1440, 900], ['wide-1920', 1920, 1080]]
const pid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const publicRoutes = ['/', '/products', '/products?category=chargers', '/products?page=2', '/products?q=Test&sort=price-asc', `/products/${pid(1)}`, `/products/${pid(5)}`, '/categories', '/services', '/contact', '/login', '/signup', '/wishlist', '/checkout', '/orders', '/nope-404']
const adminRoutes = ['/admin/dashboard', '/admin/products', '/admin/categories', '/admin/orders', '/admin/reviews', '/admin/inventory', '/admin/bookings', '/admin/banners', '/admin/settings']

const browser = await chromium.launch()
const problems = [], summary = []
const note = (m) => problems.push(m)

async function newPage(ctx, tag) {
  const page = await ctx.newPage()
  await page.route(`${HOST}/**`, handle)
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Download the React DevTools|ERR_TUNNEL_CONNECTION_FAILED|ERR_CONNECTION/.test(m.text())) note(`[${tag}] console ${m.type()}: ${m.text().slice(0, 200)}`) })
  page.on('pageerror', (e) => note(`[${tag}] page error: ${e.message.slice(0, 200)}`))
  page.on('requestfailed', (r) => { if (!r.url().includes('fonts.g')) note(`[${tag}] request failed: ${r.url().slice(0, 120)}`) })
  return page
}
async function check(page, tag, route) {
  await page.goto(BASE + route, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)
  const r = await page.evaluate(() => {
    const de = document.documentElement
    const wide = [...document.querySelectorAll('body *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > innerWidth + 1 && !e.closest('.overflow-x-auto, .no-scrollbar, [aria-hidden="true"]') && getComputedStyle(e).position !== 'fixed' }).slice(0, 3).map((e) => e.tagName + '.' + String(e.className).slice(0, 40))
    return { overflow: de.scrollWidth > innerWidth + 1, wide, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(0, 80)),
      h1: document.querySelectorAll('h1').length, title: document.title, main: !!document.querySelector('main#main'), text: document.body.innerText.slice(0, 4000),
      noName: [...document.querySelectorAll('button, a')].filter((e) => e.getClientRects().length > 0 && !(e.textContent || e.getAttribute('aria-label') || e.getAttribute('title') || e.querySelector('img[alt]:not([alt=""])')?.alt || '').trim()).map((e) => e.outerHTML.slice(0, 110)) }
  })
  if (r.overflow) note(`[${tag}] ${route}: horizontal overflow ${r.wide.join(', ')}`)
  if (r.broken.length) note(`[${tag}] ${route}: broken images ${r.broken.join(', ')}`)
  for (const h of new Set(r.noName)) note(`[${tag}] ${route}: no accessible name: ${h}`)
  if (!route.startsWith('/admin') && !route.includes('nope') && r.h1 < 1 && !['/checkout', '/orders', '/wishlist', '/login', '/signup'].includes(route)) note(`[${tag}] ${route}: no <h1>`)
  if (/NaN|undefined|\[object/.test(r.text)) note(`[${tag}] ${route}: suspicious text (NaN/undefined/[object])`)
  return r
}

for (const [name, w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const page = await newPage(ctx, name)
  for (const route of publicRoutes) await check(page, name, route)
  // admin with a stored session whose profile role is admin
  const actx = await browser.newContext({ viewport: { width: w, height: h } })
  await actx.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), adminSession())
  const apage = await newPage(actx, name + ':admin')
  for (const route of adminRoutes) await check(apage, name + ':admin', route)
  summary.push(`${name}: ${publicRoutes.length} public + ${adminRoutes.length} admin pages checked`)
  if (w === 390 || w === 1440) {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await page.screenshot({ path: `tests/e2e/shots/home-${name}.png` })
    await apage.goto(BASE + '/admin/orders', { waitUntil: 'networkidle' }); await apage.screenshot({ path: `tests/e2e/shots/admin-orders-${name}.png` })
    await apage.goto(BASE + '/admin/products', { waitUntil: 'networkidle' }); await apage.screenshot({ path: `tests/e2e/shots/admin-products-${name}.png` })
  }
  await ctx.close(); await actx.close()
}

// --- customer workflow (phone): browse -> add to cart -> checkout -> order placed ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await newPage(ctx, 'flow')
  await page.goto(BASE + '/products', { waitUntil: 'networkidle' })
  const count = await page.locator('[data-testid="card-add"]').count()
  if (count !== 12) note(`[flow] /products should show 12 cards on page 1, found ${count}`)
  const total = await page.locator('text=/29 products/').count(); if (!total) note('[flow] products total (29 published) not shown')
  await page.getByTestId('load-more').click(); await page.waitForURL(/page=2/)    // Phase 3: "Load More" replaced the numbered pages
  const more = await page.locator('[data-testid="card-add"]').count(); if (more !== 24) note(`[flow] Load More should show 24 cards, found ${more}`)
  await page.locator('[data-testid="card-add"]').first().click()
  await page.goto(BASE + `/products/${pid(2)}`, { waitUntil: 'networkidle' })
  await page.getByTestId('add-to-cart').click()
  await page.getByRole('button', { name: /cart/i }).first().click()
  await page.waitForSelector('[data-testid="cart-line"]')
  const lines = await page.locator('[data-testid="cart-line"]').count(); if (lines !== 2) note(`[flow] expected 2 cart lines, saw ${lines}`)
  await page.getByRole('button', { name: 'Proceed to Checkout' }).click(); await page.waitForURL(/checkout/)
  await page.getByRole('button', { name: /place order|confirm order/i }).first().click()
  await page.waitForTimeout(300)
  const errs = await page.locator('[role="alert"]').count(); if (!errs) note('[flow] empty checkout form showed no validation errors')
  await page.screenshot({ path: 'tests/e2e/shots/checkout-errors-390.png' })
  await ctx.close()
}
await browser.close(); server.close()
console.log(summary.join('\n'))
if (problems.length) { const u = [...new Set(problems)]; console.log(`\n${u.length} PROBLEM(S):\n` + u.join('\n')); process.exit(1) } else console.log('\nNO PROBLEMS FOUND')
