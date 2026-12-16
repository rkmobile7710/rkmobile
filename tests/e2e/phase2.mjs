// Phase 2 interaction test: product cards, quick view, product page (gallery, zoom, purchase panel, sticky bar), cart + wishlist feedback.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase2.mjs
// (needs Playwright: set NODE_PATH to a folder that contains it)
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
await new Promise((r) => server.listen(4175, r))
const BASE = 'http://localhost:4175'
const pid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
fs.mkdirSync('tests/e2e/shots', { recursive: true })

const browser = await chromium.launch()
const fails = [], passes = []
const ok = (c, m) => (c ? passes : fails).push(m)
const NOW = new Date('2026-12-05T12:00:00Z')    // fixed clock so "New Arrival" does not depend on the day the test runs
const mk = async (w, h, { touch = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })
  await ctx.clock.setFixedTime(NOW)
  const page = await ctx.newPage()
  await page.route(`${HOST}/**`, handle)
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_NAME_NOT_RESOLVED|ERR_TUNNEL|ERR_CONNECTION|DevTools/.test(m.text())) fails.push(`console ${m.type()}: ${m.text().slice(0, 160)}`) })
  return page
}
const ls = (p, k) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), k)
const card = (p, n) => p.locator('[data-testid="product-card"]').filter({ hasText: new RegExp(`Test Product ${n} with`) }).first()
const toast = (p) => p.locator('[role="status"]')
const cartQty = async (p, n) => (await ls(p, 'rk_cart')).find((i) => i.id === pid(n))?.qty || 0

// ================= DESKTOP =================
{
  const p = await mk(1440, 900)
  await p.goto(BASE + '/products', { waitUntil: 'networkidle' })
  const cards = p.locator('[data-testid="product-card"]')
  ok((await cards.count()) === 12, 'cards: 12 cards on page 1')

  // --- consistent image ratio ---
  const ratios = await p.evaluate(() => [...document.querySelectorAll('[data-testid="product-card"] a[aria-label] > div')].map((d) => { const r = d.getBoundingClientRect(); return +(r.width / r.height).toFixed(2) }))
  ok(ratios.length === 12 && ratios.every((r) => r === 1), `cards: every image box has the same 1:1 ratio (${[...new Set(ratios)].join(',')})`)

  // --- content of one discounted + rated card (product 2) ---
  const c2 = card(p, 2)
  const t2 = await c2.innerText()
  ok(/KEYPAD PHONES/i.test(t2), 'card: category shown')
  ok(/₹309/.test(t2) && /₹459/.test(t2), 'card: discounted price and original price shown')
  ok(/33% off/.test(t2), 'card: discount percentage = round((459-309)/459) = 33%')
  ok(/4\.5/.test(t2) && /\(12\)/.test(t2), 'card: rating and review count come from product data (4.5, 12)')
  ok(/In stock/.test(t2), 'card: stock indicator')
  ok((await c2.locator('svg.fill-accent').count()) === 4 + 1 || (await c2.locator('svg.fill-accent').count()) >= 4, 'card: star icons rendered for a rated product')

  // --- products WITHOUT data: no invented rating / discount ---
  const t1 = await card(p, 1).innerText()
  ok(/No reviews yet/.test(t1) && !/0\.0/.test(t1), 'card: product without reviews says "No reviews yet" (no fake rating)')
  ok(!/% off/.test(t1) && !/line-through/.test(await card(p, 1).innerHTML()), 'card: product without discount shows no discount / strike-through price')

  // --- badges derived from real data ---
  ok((await card(p, 1).getByTestId('badge-bestseller').count()) === 1, 'badge: Bestseller when sold_count >= 10 (product 1 sold 10)')
  ok((await card(p, 3).getByTestId('badge-bestseller').count()) === 0, 'badge: no Bestseller below the threshold (product 3 sold 8)')
  ok((await card(p, 1).getByTestId('badge-new').count()) === 1, 'badge: New Arrival for a product created within 30 days')
  ok((await card(p, 6).getByTestId('badge-limited').count()) === 1 && /Only 2 left/.test(await card(p, 6).innerText()), 'badge: Limited Stock + "Only 2 left" when stock <= 5')
  ok((await card(p, 2).getByTestId('badge-limited').count()) === 0, 'badge: no Limited Stock when stock is 20')

  // --- out of stock ---
  const c5 = card(p, 5)
  ok(/Out of stock/i.test(await c5.innerText()) && (await c5.getByTestId('card-add').isDisabled()), 'card: out-of-stock shows label and disables Add to Cart')
  ok((await c5.getByTestId('badge-limited').count()) === 0 && (await c5.getByTestId('badge-bestseller').count()) === 0, 'badge: out-of-stock product shows no promo badges')

  // --- hover: secondary image (product 1 has 3 photos) and zoom (product 3 has 1 photo) ---
  const c1 = card(p, 1)
  ok((await c1.locator('img[aria-hidden="true"]').count()) === 0, 'hover: second photo is NOT requested before hovering (saves bandwidth)')
  await c1.hover(); await p.waitForTimeout(900)
  const sec = c1.locator('img[aria-hidden="true"]')
  ok((await sec.count()) === 1 && (await sec.getAttribute('src')).includes('0-1'), 'hover: second photo (p/0-1) is loaded on hover')
  ok(+(await sec.evaluate((e) => getComputedStyle(e).opacity)) > 0.95, 'hover: second photo is cross-faded in')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-card-hover-desktop.png', clip: { x: 360, y: 220, width: 960, height: 520 } })
  const c3 = card(p, 3)
  await c3.hover(); await p.waitForTimeout(800)
  const scale = await c3.locator('a[aria-label] img').evaluate((e) => new DOMMatrix(getComputedStyle(e.parentElement).transform).a)
  ok(scale > 1.05, `hover: single-photo card zooms the image (scale ${scale.toFixed(2)})`)
  await p.mouse.move(5, 5)

  // --- quick-view button: hidden until hover on desktop, reachable by keyboard ---
  const eye = (n) => card(p, n).getByTestId('card-quick')
  await p.mouse.move(5, 5); await p.waitForTimeout(500)
  ok(+(await eye(3).evaluate((e) => getComputedStyle(e).opacity)) < 0.1, 'quick view: icon is hidden at rest on desktop')
  await card(p, 3).hover(); await p.waitForTimeout(500)
  ok(+(await eye(3).evaluate((e) => getComputedStyle(e).opacity)) > 0.9, 'quick view: icon appears on card hover')

  // --- wishlist (guest; existing toggleWish logic) ---
  const heart = card(p, 3).getByTestId('wish-btn')
  await heart.click(); await p.waitForTimeout(150)
  ok((await heart.getAttribute('aria-pressed')) === 'true' && (await ls(p, 'rk_wish')).includes(pid(3)), 'wishlist: heart toggles on and is stored')
  ok(/Saved to wishlist/.test(await toast(p).innerText()), 'wishlist: toast confirms')
  ok((await heart.locator('svg.fill-red-500').count()) === 1, 'wishlist: heart is filled')
  ok((await p.getByRole('link', { name: 'Wishlist' }).innerText()).includes('1'), 'wishlist: navbar badge shows 1')
  await p.waitForTimeout(700); await heart.click(); await p.waitForTimeout(150)
  ok((await heart.getAttribute('aria-pressed')) === 'false' && !(await ls(p, 'rk_wish')).includes(pid(3)), 'wishlist: heart toggles off and is removed')

  // --- Add to cart from a card (existing addToCart logic + button feedback) ---
  const add1 = card(p, 1).getByTestId('card-add')
  await add1.click(); await p.waitForTimeout(150)
  ok((await cartQty(p, 1)) === 1 && /Added/.test(await add1.innerText()), 'cart: card Add to Cart adds 1 and the button shows "Added"')
  ok(/Added to cart/.test(await toast(p).innerText()), 'cart: toast "Added to cart"')
  ok((await p.getByRole('button', { name: 'Cart' }).first().innerText()).includes('1'), 'cart: navbar badge shows 1')
  await p.waitForTimeout(2500)
  ok(/Add to Cart/.test(await add1.innerText()), 'cart: button returns to "Add to Cart" after the confirmation')
  await add1.click(); await p.waitForTimeout(150)
  ok((await cartQty(p, 1)) === 2, 'cart: clicking again increases quantity to 2')

  // stock limit: product 6 has 2 in stock; the third click must be refused and must NOT claim "Added"
  const add6 = card(p, 6).getByTestId('card-add')
  await add6.click(); await p.waitForTimeout(100); await add6.click(); await p.waitForTimeout(150)
  ok((await cartQty(p, 6)) === 2, 'cart: quantity reaches stock (2)')
  await p.waitForTimeout(2500)
  await add6.click(); await p.waitForTimeout(200)
  ok((await cartQty(p, 6)) === 2 && /already have all 2/.test(await toast(p).innerText()), 'cart: over-adding is refused with the existing "already have all 2" message')
  ok(!/Added/.test(await add6.innerText()), 'cart: button does not show a false "Added" when nothing was added')

  // ---------------- QUICK VIEW ----------------
  await p.goto(BASE + '/products', { waitUntil: 'networkidle' })
  await card(p, 2).hover(); await eye(2).click()
  const qv = p.getByRole('dialog', { name: /Test Product 2/ })
  await qv.waitFor(); await p.waitForTimeout(500)
  const q = await qv.innerText()
  ok(/Test Product 2 with a rather long name/.test(q), 'quick view: product name')
  ok(/₹309/.test(q) && /₹459/.test(q) && /33% off/.test(q) && /You save ₹150/.test(q), 'quick view: price, original price, discount %, savings')
  ok(/4\.5/.test(q) && /12 reviews/.test(q), 'quick view: rating from product data')
  ok(/In stock/.test(q), 'quick view: availability')
  ok(/Genuine product with warranty/.test(await qv.getByTestId('qv-desc').innerText()), 'quick view: short description (loaded from the full product)')
  ok((await qv.getByRole('link', { name: 'View Details' }).count()) === 1 && (await qv.getByTestId('qv-add').count()) === 1, 'quick view: Add to Cart + View Details present')
  ok(document_body_locked(await p.evaluate(() => document.body.style.overflow)), 'quick view: page behind does not scroll')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-quickview-desktop.png' })
  // quantity
  await qv.getByRole('button', { name: 'Increase quantity' }).click(); await qv.getByRole('button', { name: 'Increase quantity' }).click()
  ok((await qv.getByTestId('qty-value').innerText()) === '3', 'quick view: quantity selector increases to 3')
  await qv.getByRole('button', { name: 'Decrease quantity' }).click()
  ok((await qv.getByTestId('qty-value').innerText()) === '2', 'quick view: quantity selector decreases')
  await qv.getByRole('button', { name: 'Increase quantity' }).click()
  await qv.getByTestId('qv-add').click(); await p.waitForTimeout(200)
  ok((await cartQty(p, 2)) === 3, 'quick view: Add to Cart adds the chosen quantity (3)')
  ok(/Added to Cart/.test(await qv.getByTestId('qv-add').innerText()), 'quick view: button confirms "Added to Cart"')
  ok(/Added to cart/.test(await toast(p).innerText()) && await toast(p).isVisible(), 'quick view: toast is visible above the modal')
  const tz = await p.evaluate(() => { const t = document.querySelector('[role=status]'); const o = document.querySelector('.overlay-in'); return [+getComputedStyle(t.parentElement).zIndex, +getComputedStyle(o).zIndex] })
  ok(tz[0] > tz[1], `quick view: toast layer (${tz[0]}) is above the modal layer (${tz[1]})`)
  // View cart link opens the drawer
  await qv.getByTestId('qv-view-cart').click(); await p.waitForTimeout(500)
  ok((await qv.count()) === 0 && (await p.getByRole('dialog', { name: 'Shopping cart' }).isVisible()), 'quick view: "View cart" closes the modal and opens the cart drawer')
  ok((await p.getByTestId('cart-line').count()) >= 1, 'quick view: item is in the cart drawer')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // Escape closes + focus returns to the eye button
  await card(p, 2).hover(); await eye(2).click(); await qv.waitFor()
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  ok((await qv.count()) === 0, 'quick view: Escape closes')
  ok(await eye(2).evaluate((e) => e === document.activeElement), 'quick view: focus returns to the Quick View button')
  // X button
  await card(p, 2).hover(); await eye(2).click(); await qv.waitFor()
  await qv.getByRole('button', { name: 'Close quick view' }).click(); await p.waitForTimeout(250)
  ok((await qv.count()) === 0, 'quick view: close button closes')
  // backdrop click
  await card(p, 2).hover(); await eye(2).click(); await qv.waitFor()
  await p.mouse.click(30, 450); await p.waitForTimeout(250)
  ok((await qv.count()) === 0, 'quick view: clicking the backdrop closes')
  // focus trap
  await card(p, 2).hover(); await eye(2).click(); await qv.waitFor()
  let inside = true
  for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); inside = inside && (await p.evaluate(() => !!document.activeElement.closest('[role=dialog]'))) }
  ok(inside, 'quick view: Tab stays inside the dialog (focus trap)')
  // View Details navigates
  await qv.getByRole('link', { name: 'View Details' }).click(); await p.waitForURL(new RegExp(pid(2))); await p.waitForTimeout(800)
  ok((await p.getByRole('dialog', { name: /Test Product 2/ }).count()) === 0 && (await p.locator('h1').innerText()).includes('Test Product 2'), 'quick view: View Details opens the product page and closes the modal')
  // out of stock + stock limit in quick view
  await p.goto(BASE + '/products', { waitUntil: 'networkidle' })
  await card(p, 5).hover(); await eye(5).click()
  const q5 = p.getByRole('dialog', { name: /Test Product 5/ }); await q5.waitFor()
  ok(await q5.getByTestId('qv-add').isDisabled() && /Out of Stock/.test(await q5.innerText()) && (await q5.getByTestId('qty-value').count()) === 0, 'quick view: out-of-stock disables Add and hides the quantity selector')
  await p.keyboard.press('Escape')
  await card(p, 6).hover(); await eye(6).click()
  const q6 = p.getByRole('dialog', { name: /Test Product 6/ }); await q6.waitFor()
  await q6.getByRole('button', { name: 'Increase quantity' }).click()
  ok(await q6.getByRole('button', { name: 'Increase quantity' }).isDisabled(), 'quick view: quantity cannot exceed stock (2)')
  await p.keyboard.press('Escape')
  // multi-photo quick view
  await card(p, 1).hover(); await eye(1).click()
  const q1 = p.getByRole('dialog', { name: /Test Product 1/ }); await q1.waitFor(); await p.waitForTimeout(400)
  ok((await q1.getByRole('button', { name: /Show image/ }).count()) === 3, 'quick view: thumbnails for a product with 3 photos')
  await q1.getByRole('button', { name: 'Show image 3' }).click(); await p.waitForTimeout(200)
  ok((await q1.locator('img[alt^="Test Product 1"]').getAttribute('src')).includes('0-2'), 'quick view: thumbnail switches the main photo')
  await p.keyboard.press('Escape')
  await p.close()
}
function document_body_locked(v) { return v === 'hidden' }

// ================= PRODUCT PAGE (desktop) =================
{
  const p = await mk(1440, 900)
  await p.goto(BASE + `/products/${pid(2)}`, { waitUntil: 'networkidle' })
  const panel = p.getByTestId('buy-panel')
  const t = await panel.innerText()
  ok(/Boat/.test(t) && /Test Product 2 with/.test(await p.locator('h1').innerText()), 'page: brand and product name')
  ok((await p.getByTestId('price').innerText()) === '₹309' && (await p.getByTestId('mrp').innerText()) === '₹459' && /33% OFF/.test(await p.getByTestId('off').innerText()), 'page: price, MRP and discount %')
  ok(/You save ₹150 on MRP/.test(await p.getByTestId('savings').innerText()), 'page: savings amount (459 - 309 = 150)')
  ok(/4\.5/.test(t) && /12 reviews/.test(t), 'page: rating + review count from product data')
  ok(/In stock/.test(t) && /SKU: SKU-2/.test(t), 'page: availability and SKU')
  ok((await p.getByTestId('specs').innerText()).includes('Warranty') && (await p.getByTestId('specs').innerText()).includes('1 year'), 'page: specifications come from product data')
  ok(/Genuine product with warranty/.test(await p.locator('#desc-h + p').innerText()), 'page: description')
  const dl = await p.getByTestId('delivery-info').innerText()
  ok(/Revtipur Dumderwa/.test(dl) && /9:00 AM/.test(dl) && /Cash on Delivery is available/.test(dl) && !/\b\d+\s*(day|hour)s?\b/i.test(dl), 'page: pickup address/hours and COD come from shop settings; no invented delivery times')
  ok((await panel.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).startsWith('https://wa.me/919876543210'), 'page: WhatsApp enquiry link uses the shop number')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-details-desktop.png' })

  // quantity + add + buy now
  const panelPlus = panel.getByRole('button', { name: 'Increase quantity' })
  await panelPlus.click(); await panelPlus.click()
  ok((await panel.getByTestId('qty-value').innerText()) === '3', 'page: quantity selector works')
  await p.getByTestId('add-to-cart').click(); await p.waitForTimeout(200)
  ok((await cartQty(p, 2)) === 3 && /Added to Cart/.test(await p.getByTestId('add-to-cart').innerText()), 'page: Add to Cart adds chosen quantity and confirms')
  ok(/Added to cart/.test(await toast(p).innerText()), 'page: toast feedback')
  ok(/3 .*cart|already in your cart/.test(await panel.innerText()), 'page: panel shows how many are already in the cart')
  await p.getByTestId('view-cart-link').click(); await p.waitForTimeout(400)
  ok(await p.getByRole('dialog', { name: 'Shopping cart' }).isVisible(), 'page: "View cart" opens the cart drawer')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // wishlist (panel button + gallery heart share state)
  const wb = panel.getByTestId('wish-btn')
  await wb.click(); await p.waitForTimeout(200)
  ok(/Saved to Wishlist/.test(await wb.innerText()) && (await ls(p, 'rk_wish')).includes(pid(2)), 'page: wishlist button toggles on')
  ok((await p.getByTestId('gallery').getByTestId('wish-btn').getAttribute('aria-pressed')) === 'true', 'page: gallery heart reflects the same wishlist state')
  await p.getByTestId('gallery').getByTestId('wish-btn').click(); await p.waitForTimeout(200)
  ok(/Add to Wishlist/.test(await wb.innerText()) && !(await ls(p, 'rk_wish')).includes(pid(2)), 'page: gallery heart toggles it off again')

  // rating link jumps to reviews
  const y0 = await p.evaluate(() => scrollY)
  await p.getByTestId('rating-link').click(); await p.waitForTimeout(1200)
  ok((await p.evaluate(() => scrollY)) > y0 + 200 && (await p.locator('#reviews').evaluate((e) => Math.abs(e.getBoundingClientRect().top))) < 250, 'page: rating link scrolls to the reviews')

  // sticky purchase panel on desktop
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await p.goto(BASE + `/products/${pid(1)}`, { waitUntil: 'networkidle' })
  const panelTop0 = await p.getByTestId('buy-panel').evaluate((e) => e.getBoundingClientRect().top)
  await p.evaluate(() => window.scrollTo({ top: 260, behavior: 'instant' })); await p.waitForTimeout(300)
  const b = await p.getByTestId('buy-panel').evaluate((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), hdr: Math.round(document.querySelector('header').getBoundingClientRect().bottom) } })
  ok(b.top >= b.hdr && b.top < 150 && b.bottom < 900, `page: purchase panel is sticky on desktop (was at ${Math.round(panelTop0)}px, now top=${b.top}px just under the ${b.hdr}px header)`)
  ok(!(await p.getByTestId('sticky-bar').isVisible()), 'page: mobile sticky bar is not shown on desktop')
  ok(await p.getByTestId('add-to-cart').isVisible(), 'page: Add to Cart stays reachable while scrolling')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-details-sticky-desktop.png' })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))

  // ---- gallery (product 1 has 3 photos) ----
  const g = p.getByTestId('gallery'), main = g.getByTestId('gallery-main').locator('img')
  ok((await g.getByTestId('gallery-thumb').count()) === 3, 'gallery: 3 thumbnails')
  ok((await main.getAttribute('src')).includes('0-0') && (await g.getByTestId('gallery-thumb').first().getAttribute('aria-current')) === 'true', 'gallery: first photo selected')
  await g.getByTestId('gallery-thumb').nth(1).click(); await p.waitForTimeout(200)
  ok((await main.getAttribute('src')).includes('0-1') && /2 \/ 3/.test(await g.innerText()), 'gallery: thumbnail click switches the main photo (2 / 3)')
  await g.getByRole('button', { name: 'Next image' }).click(); await g.getByRole('button', { name: 'Next image' }).click(); await p.waitForTimeout(150)
  ok((await main.getAttribute('src')).includes('0-0'), 'gallery: next arrow wraps around to the first photo')
  await g.getByRole('button', { name: 'Previous image' }).click(); await p.waitForTimeout(150)
  ok((await main.getAttribute('src')).includes('0-2'), 'gallery: previous arrow wraps to the last photo')
  // hover zoom
  const mb = await g.getByTestId('gallery-main').boundingBox()
  await p.mouse.move(mb.x + mb.width * 0.7, mb.y + mb.height * 0.4); await p.waitForTimeout(400)
  const sc = await main.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
  ok(sc > 2, `gallery: hover zoom follows the pointer (scale ${sc.toFixed(2)})`)
  await p.mouse.move(5, 5)
  // lightbox
  await g.getByTestId('gallery-main').click(); const lb = p.getByTestId('lightbox'); await lb.waitFor()
  ok(/\d \/ 3/.test(await lb.innerText()), 'lightbox: opens full screen')
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150)
  ok(/1 \/ 3/.test(await lb.innerText()), 'lightbox: ArrowRight goes to the next photo')
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150)
  ok(/3 \/ 3/.test(await lb.innerText()), 'lightbox: ArrowLeft goes back')
  await lb.getByTestId('lightbox-zoom').click(); await p.waitForTimeout(250)
  const zw = await lb.locator('img[alt*="photo"]').evaluate((e) => e.getBoundingClientRect().width)
  ok((await lb.getByTestId('lightbox-zoom').getAttribute('aria-pressed')) === 'true' && zw >= 1100, `lightbox: zoom button enlarges the photo (${Math.round(zw)}px wide)`)
  await p.screenshot({ path: 'tests/e2e/shots/phase2-lightbox-zoom-desktop.png' })
  await lb.getByTestId('lightbox-zoom').click(); await p.waitForTimeout(150)
  await lb.getByRole('button', { name: 'Next photo' }).click(); await p.waitForTimeout(150)
  ok(/1 \/ 3/.test(await lb.innerText()), 'lightbox: next button works')
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  ok((await lb.count()) === 0, 'lightbox: Escape closes')

  // ---- related products ----
  await p.locator('section[aria-label="Related products"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(900)
  const rel = p.locator('section[aria-label="Related products"] [data-testid="product-card"]')
  ok((await rel.count()) >= 1, `related: ${await rel.count()} related products from the same category`)
  ok(!(await rel.evaluateAll((els) => els.some((e) => e.textContent.includes('Test Product 1 with')))), 'related: current product is not listed')
  const ra = rel.first().getByTestId('card-add'); const before = (await ls(p, 'rk_cart')).length
  await ra.click(); await p.waitForTimeout(200)
  ok((await ls(p, 'rk_cart')).length === before + 1, 'related: Add to Cart works on related cards')
  await rel.first().hover(); await rel.first().getByTestId('card-quick').click()
  await p.getByTestId('quick-view').waitFor({ timeout: 5000 }).catch(() => {}); ok(await p.getByTestId('quick-view').isVisible(), 'related: Quick View works on related cards')
  await p.keyboard.press('Escape')

  // ---- buy now ----
  await p.goto(BASE + `/products/${pid(3)}`, { waitUntil: 'networkidle' })
  await p.getByTestId('buy-now').click(); await p.waitForURL(/checkout/)
  ok((await cartQty(p, 3)) === 1, 'page: Buy Now adds the item and goes to checkout')

  // ---- out of stock + limited stock states ----
  await p.goto(BASE + `/products/${pid(5)}`, { waitUntil: 'networkidle' })
  ok(await p.getByTestId('add-to-cart').isDisabled() && await p.getByTestId('buy-now').isDisabled(), 'page: out of stock disables Add to Cart and Buy Now')
  ok((await p.getByTestId('delivery-info').count()) === 0 && /out of stock/i.test(await p.getByTestId('buy-panel').innerText()), 'page: out of stock hides pickup/delivery info and explains')
  await p.goto(BASE + `/products/${pid(6)}`, { waitUntil: 'networkidle' })
  const pp = p.getByTestId('buy-panel').getByRole('button', { name: 'Increase quantity' })
  await pp.click()
  ok(await pp.isDisabled() && (await p.getByTestId('badge-limited').count()) >= 1 && /Only 2 left/.test(await p.getByTestId('buy-panel').innerText()), 'page: limited stock shows badge, "Only 2 left", quantity capped at 2')

  // ---- not found ----
  await p.goto(BASE + `/products/${pid(999)}`, { waitUntil: 'networkidle' })
  ok(/Product not found/.test(await p.locator('main').innerText()), 'page: unknown product shows a friendly message')
  await p.close()
}

// ================= PHONE =================
{
  const p = await mk(390, 844, { touch: true })
  await p.goto(BASE + '/products', { waitUntil: 'networkidle' })
  ok(+(await card(p, 2).getByTestId('card-quick').evaluate((e) => getComputedStyle(e).opacity)) === 1, 'phone: quick-view icon is always visible (no hover on touch)')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-cards-phone-390.png' })
  const heights = await p.evaluate(() => [...document.querySelectorAll('[data-testid=product-card]')].slice(0, 12).map((c) => Math.round(c.getBoundingClientRect().height)))
  const rows = []; for (let i = 0; i < heights.length; i += 2) rows.push(heights[i] === heights[i + 1])
  ok(rows.every(Boolean), 'phone: cards in the same row have equal height (CTA aligned)')
  await card(p, 2).getByTestId('card-quick').tap()
  const qv = p.getByTestId('quick-view'); await qv.waitFor(); await p.waitForTimeout(500)
  const addBox = await qv.getByTestId('qv-add').boundingBox()
  ok(addBox && addBox.y + addBox.height <= 844, `phone: quick view shows Add to Cart without scrolling (bottom at ${Math.round(addBox.y + addBox.height)}px of 844)`)
  await p.screenshot({ path: 'tests/e2e/shots/phase2-quickview-phone-390.png' })
  await qv.getByTestId('qv-add').tap(); await p.waitForTimeout(200)
  ok((await cartQty(p, 2)) === 1, 'phone: quick view add works by tap')
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)

  // ---- product page ----
  await p.goto(BASE + `/products/${pid(1)}`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600)
  const bar = p.getByTestId('sticky-bar')
  ok(await bar.isVisible() && (await p.evaluate(() => document.body.classList.contains('has-buybar'))), 'phone: sticky Add to Cart bar is visible while the main buttons are below the fold')
  const wa = await p.locator('.wa-fab').evaluate((e) => e.getBoundingClientRect().bottom)
  const barTop = await bar.evaluate((e) => e.getBoundingClientRect().top)
  ok(wa <= barTop + 1, `phone: WhatsApp button is lifted above the sticky bar (${Math.round(wa)} <= ${Math.round(barTop)})`)
  ok(/₹199/.test(await bar.innerText()), 'phone: bar shows the price')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-details-phone-390.png' })
  // swipe the gallery
  const swipe = (dx) => p.getByTestId('gallery-main').evaluate((el, d) => {
    const mkT = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [mkT(200)], changedTouches: [mkT(200)] }))
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [mkT(200 + d)] }))
  }, dx)
  await swipe(-120); await p.waitForTimeout(200)
  ok(/2 \/ 3/.test(await p.getByTestId('gallery').innerText()), 'phone: swipe left goes to the next photo')
  await swipe(120); await p.waitForTimeout(200)
  ok(/1 \/ 3/.test(await p.getByTestId('gallery').innerText()), 'phone: swipe right goes back')
  // bar quantity + add
  await bar.getByRole('button', { name: 'Increase quantity' }).tap(); await bar.getByRole('button', { name: 'Increase quantity' }).tap()
  ok((await bar.getByTestId('qty-value').innerText()) === '3', 'phone: bar quantity stepper works')
  await p.getByTestId('sticky-add').tap(); await p.waitForTimeout(250)
  ok((await cartQty(p, 1)) === 3 && /Added/.test(await p.getByTestId('sticky-add').innerText()), 'phone: bar Add to Cart adds the chosen quantity and confirms')
  const tb = await toast(p).evaluate((e) => e.getBoundingClientRect().bottom)
  ok(await toast(p).isVisible() && tb <= (await bar.evaluate((e) => e.getBoundingClientRect().top)) + 1, 'phone: toast shows above the sticky bar, not hidden behind it')
  await p.screenshot({ path: 'tests/e2e/shots/phase2-cart-feedback-phone-390.png' })
  // when the panel's own buttons are on screen the bar steps aside
  await p.getByTestId('add-to-cart').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(600)
  ok(!(await bar.isVisible()) && !(await p.evaluate(() => document.body.classList.contains('has-buybar'))), 'phone: bar hides while the main Add to Cart is on screen')
  ok((await p.getByTestId('qty-value').first().innerText()) === '3', 'phone: quantity stays in sync between panel and bar')
  await p.evaluate(() => window.scrollTo({ top: 3000, behavior: 'instant' })); await p.waitForTimeout(500)
  ok(await bar.isVisible(), 'phone: bar returns when scrolling down')
  ok(!(await p.evaluate(() => document.body.classList.contains('has-buybar') === false)), 'phone: body flag set again')
  // leaving the page removes the flag
  await p.goto(BASE + '/products', { waitUntil: 'networkidle' })
  ok(!(await p.evaluate(() => document.body.classList.contains('has-buybar'))), 'phone: the lifted-WhatsApp flag is cleared on other pages')
  await p.close()
}

// ================= RESPONSIVE: no horizontal overflow, sensible layout at every size =================
for (const [name, w, h] of [['phone-360', 360, 740], ['phone-390', 390, 844], ['tablet-768', 768, 1024], ['laptop-1024', 1024, 768], ['desktop-1440', 1440, 900], ['wide-1920', 1920, 1080]]) {
  const p = await mk(w, h)
  for (const route of ['/products', `/products/${pid(1)}`, `/products/${pid(2)}`, `/products/${pid(5)}`]) {
    await p.goto(BASE + route, { waitUntil: 'networkidle' }); await p.waitForTimeout(300)
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth > innerWidth + 1, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
      noName: [...document.querySelectorAll('button, a')].filter((e) => e.getClientRects().length > 0 && !(e.textContent || e.getAttribute('aria-label') || e.getAttribute('title') || '').trim()).length, text: document.body.innerText }))
    ok(!r.over, `${name} ${route.replace(/[0-9a-f-]{36}/, ':id')}: no horizontal overflow`)
    ok(r.broken === 0, `${name} ${route.replace(/[0-9a-f-]{36}/, ':id')}: no broken images`)
    ok(r.noName === 0, `${name} ${route.replace(/[0-9a-f-]{36}/, ':id')}: every button/link has an accessible name`)
    ok(!/NaN|undefined|\[object/.test(r.text), `${name} ${route.replace(/[0-9a-f-]{36}/, ':id')}: no NaN/undefined text`)
  }
  await p.goto(BASE + `/products/${pid(1)}`, { waitUntil: 'networkidle' })
  const lay = await p.evaluate(() => { const g = document.querySelector('[data-testid=gallery]').getBoundingClientRect(), b = document.querySelector('[data-testid=buy-panel]').getBoundingClientRect(); return { sideBySide: b.left >= g.right - 1 } })
  ok(lay.sideBySide === (w >= 768), `${name}: gallery and purchase panel are ${w >= 768 ? 'side by side' : 'stacked'}`)
  await p.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' })); await p.waitForTimeout(500)
  const barShown = await p.getByTestId('sticky-bar').isVisible()
  ok(barShown === (w < 1024), `${name}: after scrolling past the buttons the sticky bar is ${w < 1024 ? 'shown' : 'hidden'} (bar below 1024px, sticky panel from 1024px)`)
  await p.close()
}

await browser.close(); server.close()
console.log(`${passes.length} passed, ${fails.length} failed`)
if (fails.length) { console.log('\nFAILURES:\n' + [...new Set(fails)].join('\n')); process.exit(1) }
