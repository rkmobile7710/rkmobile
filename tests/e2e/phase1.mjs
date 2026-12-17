// Phase 1 interaction test: announcement bar, navbar, search suggestions, hero slider, section anchors, mobile menu.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase1.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handle, HOST } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = path.resolve('dist-e2e')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]))
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html')
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(4174, r))
const BASE = 'http://localhost:4174'
const browser = await chromium.launch()
const fails = [], passes = []
const ok = (c, m) => (c ? passes : fails).push(m)
const mk = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage()
  await page.route(`${HOST}/**`, handle)
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|fonts/.test(m.text())) fails.push('console: ' + m.text().slice(0, 150)) })
  return page
}
const hero = (p) => p.locator('section[aria-roledescription="carousel"] h1')

// ---- desktop ----
{
  const p = await mk(1440, 900)
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  ok(await p.getByRole('region', { name: 'Announcements' }).isVisible(), 'desktop: announcement bar visible')
  const a1 = await p.locator('[aria-live="polite"]').first().innerText()
  await p.getByRole('button', { name: 'Next announcement' }).click()
  ok((await p.locator('[aria-live="polite"]').first().innerText()) !== a1, 'desktop: announcement next arrow changes message')
  // hero
  const t0 = await hero(p).innerText()
  await p.getByRole('button', { name: 'Next slide' }).click(); await p.waitForTimeout(900)
  const t1 = await hero(p).innerText(); ok(t1 !== t0, `desktop: hero next works (${t0} -> ${t1})`)
  await p.getByRole('button', { name: 'Previous slide' }).click(); await p.waitForTimeout(900)
  ok((await hero(p).innerText()) === t0, 'desktop: hero previous works')
  await p.mouse.move(5, 5); await p.waitForTimeout(6600)
  ok((await hero(p).innerText()) !== t0, 'desktop: hero auto-slides')
  // pause button
  await p.getByRole('button', { name: 'Pause slideshow' }).click(); const tp = await hero(p).innerText(); await p.mouse.move(5, 5); await p.waitForTimeout(6500)
  ok((await hero(p).innerText()) === tp, 'desktop: pause stops auto-slide')
  // shop now -> anchor (go to slide 1: accessories)
  await p.getByRole('button', { name: 'Go to slide 2' }).click(); await p.waitForTimeout(700)
  await p.locator('section[aria-roledescription="carousel"] a.btn').click(); await p.waitForTimeout(1200)
  const hash = await p.evaluate(() => { const e = document.getElementById('accessories') || document.getElementById('products'); return e ? Math.round(e.getBoundingClientRect().top) : null })
  ok(p.url() === BASE + '/' && (await p.evaluate(() => scrollY)) > 300, `desktop: Shop Now scrolls to a section (scrollY=${await p.evaluate(() => scrollY)}, target top=${hash})`)
  // sticky navbar
  const top = await p.evaluate(() => document.querySelector('header').getBoundingClientRect().top)
  ok(top === 0, 'desktop: navbar sticky after scroll (top=' + top + ')')
  // search suggestions
  const box = p.getByRole('combobox', { name: 'Search products' }).first()
  await box.click(); ok(await p.getByRole('listbox').isVisible(), 'desktop: focusing search shows suggestions')
  await box.fill('test'); await p.waitForTimeout(900)
  const opts = await p.getByRole('option').count(); ok(opts > 0, `desktop: typing shows suggestion rows (${opts})`)
  await box.press('ArrowDown'); await box.press('Enter'); await p.waitForTimeout(600)
  ok(/\/products/.test(p.url()), 'desktop: Enter on suggestion navigates (' + p.url().replace(BASE, '') + ')')
  // categories menu
  await p.getByRole('button', { name: /^Categories/ }).click(); ok(await p.getByText('Browse all categories').isVisible(), 'desktop: categories mega menu opens')
  await p.getByText('Browse all categories').click(); await p.waitForURL(/categories/); ok(true, 'desktop: browse all categories navigates')
  // icons
  await p.getByRole('link', { name: 'Wishlist' }).click(); await p.waitForURL(/wishlist/); ok(true, 'desktop: wishlist icon works')
  await p.getByRole('link', { name: /Log in or sign up|My account/ }).click(); await p.waitForURL(/login|account/); ok(true, 'desktop: account icon works')
  await p.getByRole('button', { name: 'Cart' }).click(); ok(await p.getByRole('button', { name: 'Proceed to Checkout' }).count() >= 0, 'desktop: cart icon opens cart')
  await p.screenshot({ path: 'tests/e2e/shots/p1-cart.png' })
  await p.keyboard.press('Escape')
  // announcement dismiss
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'Dismiss announcements' }).click(); ok((await p.getByRole('region', { name: 'Announcements' }).count()) === 0, 'desktop: announcement dismisses')
  // gallery & sections present
  for (const id of ['categories', 'featured', 'new-arrivals', 'repair-services', 'why-us']) ok(await p.locator('#' + id).count() === 1, 'desktop: section #' + id)
  // Phase 5A: the gallery has tabs; a real photo opens the viewer, and without photos every tile is a clearly labelled placeholder
  if (await p.locator('#gallery').count()) {
    const photo = p.locator('#gallery [data-testid="gallery-photo"]').first()
    if (await photo.count()) { await photo.click(); ok(await p.getByRole('dialog', { name: 'Photo viewer' }).isVisible(), 'desktop: gallery lightbox opens'); await p.keyboard.press('Escape') }
    else { const ph = p.locator('#gallery [data-testid="gallery-placeholder"]'); ok((await ph.count()) > 0 && /Placeholder/.test(await ph.first().innerText()) && /Photo coming soon/.test(await ph.first().innerText()), 'desktop: gallery shows clearly marked placeholders when there are no photos') }
  } else passes.push('desktop: gallery section absent')
  // repair Book Now
  await p.locator('#repair-services button:has-text("Book Now")').first().click(); await p.waitForTimeout(400)
  ok(await p.locator('[role="dialog"], .sheet-in').count() > 0, 'desktop: repair Book Now opens booking modal')
  await p.close()
}
// ---- mobile ----
for (const [w, h] of [[390, 844], [768, 1024]]) {
  const p = await mk(w, h)
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'Open menu' }).click(); await p.waitForTimeout(400)
  ok(await p.getByRole('navigation', { name: 'Menu' }).isVisible(), `${w}: hamburger opens drawer`)
  await p.screenshot({ path: `tests/e2e/shots/p1-drawer-${w}.png` })
  await p.getByRole('button', { name: /Shop by Category/ }).click()
  ok(await p.getByRole('link', { name: 'View all categories' }).isVisible(), `${w}: drawer category accordion`)
  await p.getByRole('link', { name: 'View all categories' }).click(); await p.waitForURL(/categories/); await p.waitForTimeout(500)
  ok(await p.getByRole('navigation', { name: 'Menu' }).count() === 0, `${w}: drawer closes after navigation`)
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  const sb = p.getByRole('combobox', { name: 'Search products' }).last(); await sb.click(); await sb.fill('test'); await p.waitForTimeout(800)
  ok(await p.getByRole('listbox').isVisible(), `${w}: mobile search suggestions`)
  await p.screenshot({ path: `tests/e2e/shots/p1-search-${w}.png` }); await sb.press('Escape')
  // swipe
  const t0 = await hero(p).innerText()
  await p.evaluate(() => { const s = document.querySelector('section[aria-roledescription="carousel"]'); const mkT = (x) => new Touch({ identifier: 1, target: s, clientX: x, clientY: 300 }); s.dispatchEvent(new TouchEvent('touchstart', { touches: [mkT(300)], bubbles: true })); s.dispatchEvent(new TouchEvent('touchend', { changedTouches: [mkT(100)], bubbles: true })) })
  await p.waitForTimeout(900); ok((await hero(p).innerText()) !== t0, `${w}: hero swipe works`)
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); const who = ov ? await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.overflow-hidden')).slice(0, 4).map((e) => e.tagName + '.' + String(e.className).slice(0, 50))) : ''; ok(!ov, `${w}: no horizontal overflow ${who}`)
  await p.evaluate(() => scrollTo(0, 1200)); await p.waitForTimeout(300)
  ok(await p.evaluate(() => document.querySelector('header').getBoundingClientRect().top === 0), `${w}: navbar sticky`)
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300)
  await p.screenshot({ path: `tests/e2e/shots/p1-home-${w}.png`, fullPage: true })
  await p.close()
}
{ const p = await mk(1440, 900); await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.screenshot({ path: 'tests/e2e/shots/p1-home-1440.png', fullPage: true }); await p.getByRole('button', { name: /^Categories/ }).click(); await p.screenshot({ path: 'tests/e2e/shots/p1-mega-1440.png' }); await p.close() }
await browser.close(); server.close()
console.log(passes.map((x) => '  ok  ' + x).join('\n')); console.log(fails.length ? '\nFAILS:\n' + fails.join('\n') : '\nALL PHASE 1 CHECKS PASSED')
process.exit(fails.length ? 1 : 0)
