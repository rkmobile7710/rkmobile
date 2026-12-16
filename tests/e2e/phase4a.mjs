// Phase 4A: admin shell + dashboard. Expected numbers are computed here from the raw rows the test serves.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase4a.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handle, adminSession, HOST, products } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = path.resolve('dist-e2e')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]))
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html')
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(4177, r))
const BASE = 'http://localhost:4177'
fs.mkdirSync('tests/e2e/shots', { recursive: true })

const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'delivered', 'cancelled']
const orders = Array.from({ length: 24 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(8000 + i).padStart(12, '0')}`, order_number: `RK-T-${i + 1}`, customer_name: 'Test Customer', customer_phone: '9876543210',
  payment_method: 'cod', payment_status: i % 4 === 0 ? 'paid' : 'unpaid', status: statuses[i % statuses.length], created_at: new Date(Date.now() - i * 20 * 3600e3).toISOString(),
  subtotal: 500 + i * 100, discount_total: 0, total: 500 + i * 100, order_items: [] }))
const sales = orders.filter((o) => o.status !== 'cancelled')
const inr = (n) => '₹' + n.toLocaleString('en-IN')

const fails = [], passes = []
const ok = (c, m) => (c ? passes : fails).push(m)
const browser = await chromium.launch()

async function open(w, h, { url = '/admin/dashboard', data = orders, fail = false, session = adminSession() } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  if (session) await ctx.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), session)
  const page = await ctx.newPage()
  await page.route(`${HOST}/**`, (route) => {
    const u = new URL(route.request().url()), m = route.request().method()
    const reply = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) })
    if (u.pathname === '/rest/v1/orders' && m === 'GET') return fail ? reply(500, { message: 'boom' }) : reply(200, data)
    if (u.pathname === '/rest/v1/rpc/admin_adjust_stock' && m === 'POST') return reply(200, 25)
    return handle(route)
  })
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_|DevTools|Failed to load resource/.test(m.text())) fails.push(`console ${m.type()}: ${m.text().slice(0, 160)}`) })
  await page.goto(BASE + url, { waitUntil: 'networkidle' })
  return page
}
const text = async (l) => (await l.innerText()).replace(/\s+/g, ' ')
const card = (p, label) => p.getByTestId('stat-card').filter({ hasText: new RegExp(label, 'i') })
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)

{ // access control
  const p = await open(1280, 800, { session: null })
  ok(p.url().endsWith('/admin/login'), 'auth: signed-out visitor is sent to /admin/login')
  ok((await p.getByTestId('stat-card').count()) === 0, 'auth: no figures for signed-out visitor')
}
{ // desktop
  const p = await open(1440, 900)
  ok((await p.getByTestId('stat-card').count()) === 6, 'six stat cards')
  const expect = [['Total Products', products.length], ['Total Orders', orders.length], ['Pending Orders', orders.filter((o) => o.status === 'pending').length],
    ['Total Revenue', inr(sales.reduce((s, o) => s + o.total, 0))], ['Low Stock', products.filter((x) => x.stock <= 5).length], ['Total Reviews', 0]]
  for (const [l, v] of expect) ok((await text(card(p, l))).includes(String(v)), `card ${l} = ${v}`)
  ok((await p.getByTestId('sales-bar').count()) === 7, 'sales chart: 7 bars')
  await p.getByRole('button', { name: '30 days' }).click()
  ok((await p.getByTestId('sales-bar').count()) === 30, 'sales chart: 30 bars')
  await p.getByTestId('sales-bar').last().hover()
  ok(/placed/.test(await text(p.getByTestId('sales-chart'))), 'sales chart: hover shows day detail')
  await p.getByRole('button', { name: 'Show as table' }).click()
  ok((await p.getByTestId('sales-chart').locator('tbody tr').count()) === 30, 'sales chart: table view')
  await p.getByRole('button', { name: 'Show chart' }).click()
  await p.getByRole('button', { name: '7 days' }).click()
  await p.mouse.move(0, 0)
  await p.screenshot({ path: 'tests/e2e/shots/dashboard-1440.png', fullPage: true })

  const bell = p.getByRole('button', { name: /^Notifications/ })
  await bell.click()
  ok(/pending order/.test(await text(p.getByRole('region', { name: /^Notifications/ }))), 'bell: lists pending orders')
  await p.screenshot({ path: 'tests/e2e/shots/notifications-1440.png' })
  await p.keyboard.press('Escape')
  ok((await p.getByRole('region', { name: /^Notifications/ }).count()) === 0, 'bell: Escape closes')
  await p.getByRole('button', { name: 'Account menu' }).click()
  ok((await text(p.getByRole('region', { name: 'Account menu' }))).includes('admin@example.com'), 'profile: shows email')
  await p.mouse.click(400, 500)
  ok((await p.getByRole('region', { name: 'Account menu' }).count()) === 0, 'profile: outside click closes')

  const aside = p.locator('aside').first()
  const wide = (await aside.boundingBox()).width
  await p.getByRole('button', { name: 'Collapse sidebar' }).click(); await p.waitForTimeout(300)
  ok((await aside.boundingBox()).width < 90 && wide > 200, 'sidebar collapses')
  ok((await aside.getByRole('link', { name: 'Orders' }).count()) === 1, 'collapsed sidebar links keep names')
  await p.screenshot({ path: 'tests/e2e/shots/dashboard-collapsed-1440.png' })
  await p.reload({ waitUntil: 'networkidle' })
  ok((await aside.boundingBox()).width < 90, 'collapsed state survives reload')

  // real activity: change stock on the Inventory page, then look at the dashboard
  await aside.getByRole('link', { name: 'Inventory' }).click()
  await p.getByRole('button', { name: /^Add stock to/ }).first().click()
  await aside.getByRole('link', { name: 'Dashboard' }).click()
  ok(/Added 1 stock to/.test(await text(p.getByTestId('recent-activity'))), 'activity: records a real admin action')
}
for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1920, 1080]]) {
  const p = await open(w, h)
  ok(!(await overflow(p)), `${w}px: no horizontal overflow`)
  await p.screenshot({ path: `tests/e2e/shots/dashboard-${w}.png`, fullPage: true })
  await p.getByRole('button', { name: /^Notifications/ }).click()
  const b = await p.getByRole('region', { name: /^Notifications/ }).boundingBox()
  ok(b.x >= 0 && b.x + b.width <= w, `${w}px: notification panel fits`)
  await p.keyboard.press('Escape')
  if (w < 1024) {
    await p.getByRole('button', { name: 'Open menu' }).click(); await p.waitForTimeout(300)
    const d = p.getByRole('dialog', { name: 'Admin menu' })
    ok(await d.isVisible(), `${w}px: drawer opens`)
    if (w === 390) await p.screenshot({ path: 'tests/e2e/shots/drawer-390.png' })
    await p.keyboard.press('Escape')
    ok((await d.count()) === 0, `${w}px: Escape closes drawer`)
    await p.getByRole('button', { name: 'Open menu' }).click()
    await d.getByRole('link', { name: /Products/ }).click(); await p.waitForURL(/admin\/products/)
    ok((await d.count()) === 0, `${w}px: drawer closes after navigation`)
  }
}
{
  const p = await open(1280, 800, { data: [] })
  ok((await text(card(p, 'Total Revenue'))).includes('—'), 'empty: revenue shows a dash, not a number')
  ok(/No sales in the last/.test(await text(p.getByTestId('sales-chart'))), 'empty: sales chart message')
}
{
  const p = await open(1280, 800, { fail: true })
  ok((await p.getByRole('button', { name: 'Try again' }).count()) === 1, 'error: retry offered')
  ok((await p.getByTestId('stat-card').count()) === 0, 'error: no zero figures shown')
}

await browser.close(); server.close()
console.log(passes.map((m) => '  ok  ' + m).join('\n'))
if (fails.length) console.log([...new Set(fails)].map((m) => ' FAIL ' + m).join('\n'))
console.log(`\n${passes.length} passed, ${fails.length} failed`)
process.exit(fails.length ? 1 : 0)
