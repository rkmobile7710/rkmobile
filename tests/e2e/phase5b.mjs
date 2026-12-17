// Phase 5B: final audit. Layout at six phone/tablet/desktop widths, plus accessibility checks
// (colour contrast, labels, alt text, visible focus, dialogs) on every customer and admin page.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase5b.mjs
//   SHOTS=/some/dir node tests/e2e/phase5b.mjs    (optional: save screenshots of key pages)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handle, adminSession, HOST } from './mock-backend.mjs'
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
await new Promise((r) => server.listen(4175, r))
const BASE = 'http://localhost:4175'
const SHOTS = process.env.SHOTS
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })

const sizes = [['360', 360, 740], ['390', 390, 844], ['430', 430, 932], ['768', 768, 1024], ['1024', 1024, 768], ['1440', 1440, 900]]
const pid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const publicRoutes = ['/', '/products', '/products?category=chargers', '/products?q=Test&sort=price-asc&view=list', `/products/${pid(1)}`, `/products/${pid(2)}`, '/categories', '/services', '/contact', '/login', '/signup', '/wishlist', '/checkout', '/orders', '/nope-404']
const adminRoutes = ['/admin/dashboard', '/admin/products', '/admin/categories', '/admin/orders', '/admin/reviews', '/admin/inventory', '/admin/bookings', '/admin/banners', '/admin/settings', '/admin/profile']

const problems = [], note = (m) => problems.push(m)
const browser = await chromium.launch()

// Runs inside the page. Returns what is wrong on the current screen.
function inPage() {
  const out = { contrast: [], noLabel: [], noAlt: [], small: [], overlap: [], dupIds: [], badImg: [], rowOverflow: [] }
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 } }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 })
  const bgOf = (el) => {
    const stack = []
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.backgroundImage !== 'none') return null            // gradient / photo behind the text: cannot be measured here
      const c = parse(cs.backgroundColor)
      if (c && c.a > 0) { stack.push(c); if (c.a === 1) break }
    }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (const c of stack.reverse()) base = mix(c, base)
    return base
  }
  const seen = new Set()
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0 || !el.getClientRects().length) continue
    if (el.closest('[aria-hidden="true"], svg, .sr-only')) continue
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)
    if (own) {
      const fg0 = parse(cs.color), bg = bgOf(el)
      if (fg0 && bg) {
        let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity
        if (op < 0.5) continue                                   // still fading in (or an intentionally faded element)
        const fg = mix({ ...fg0, a: fg0.a * op }, bg)
        const l1 = lum(fg), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
        const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold)
        const need = large ? 3 : 4.5
        const disabled = el.closest('[disabled], [aria-disabled="true"], .opacity-50')
        if (ratio < need && !disabled) { const k = el.tagName + cs.color + (el.textContent || '').trim().slice(0, 30); if (!seen.has(k)) { seen.add(k); out.contrast.push(`${ratio.toFixed(2)}:1 "${el.textContent.trim().slice(0, 40)}" <${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}">`) } }
      }
    }
  }
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'
  for (const el of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
    if (!vis(el) && el.type !== 'file' && el.type !== 'checkbox' && el.type !== 'radio') continue
    const named = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label') || el.getAttribute('title')
    if (!named) out.noLabel.push(el.outerHTML.slice(0, 120))
  }
  for (const img of document.images) {
    if (!img.hasAttribute('alt')) out.noAlt.push(img.src.slice(-50))
    if (img.complete && img.naturalWidth === 0 && img.src) out.badImg.push(img.src.slice(-60))
  }
  if (innerWidth <= 430) {
    for (const el of document.querySelectorAll('a[href], button, [role=button], select, input:not([type=hidden]):not([type=file])')) {
      if (!vis(el) || el.closest('.sr-only, [aria-hidden="true"]') || el.classList.contains('skip-link')) continue
      if (el.type === 'checkbox' || el.type === 'radio') { if (el.closest('label') && el.closest('label').getBoundingClientRect().height >= 32) continue }
      const b = el.getBoundingClientRect()
      if (b.width < 24 || b.height < 24) { const inline = getComputedStyle(el).display === 'inline' && el.tagName === 'A'; if (!inline) out.small.push(`${Math.round(b.width)}x${Math.round(b.height)} ${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 25)}"`) }
    }
  }
  const ids = {}; for (const e of document.querySelectorAll('[id]')) ids[e.id] = (ids[e.id] || 0) + 1
  out.dupIds = Object.entries(ids).filter(([, n]) => n > 1).map(([k]) => k)
  // text spilling out of its own box (clipped words, overlapping labels)
  for (const el of document.querySelectorAll('button, a, span, p, h1, h2, h3, h4, td, label, li')) {
    if (!vis(el) || el.closest('.sr-only, [aria-hidden="true"]')) continue
    const cs = getComputedStyle(el)
    if (cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis' && !/clamp/.test(String(el.className)) && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && cs.overflowX === 'hidden' && !cs.webkitLineClamp) out.rowOverflow.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}>${el.clientWidth}`)
  }
  return out
}

async function mk(tag, w, h, admin) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 768 })
  if (admin) await ctx.addInitScript((s) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(s)), adminSession())
  const page = await ctx.newPage()
  await page.route(`${HOST}/**`, handle)
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Download the React DevTools|ERR_TUNNEL|ERR_CONNECTION|fonts\.g|Failed to load resource.*(40[34])/.test(m.text())) note(`[${tag}] console ${m.type()}: ${m.text().slice(0, 220)}`) })
  page.on('pageerror', (e) => note(`[${tag}] page error: ${e.message.slice(0, 220)}`))
  page.on('requestfailed', (r) => { if (!/fonts\.g/.test(r.url())) note(`[${tag}] request failed: ${r.url().slice(0, 120)}`) })
  return { ctx, page }
}

const agg = {}   // collapse identical findings across widths so the report stays readable
const add = (kind, route, msg, tag) => { const k = `${kind} | ${route} | ${msg}`; (agg[k] ||= new Set()).add(tag) }

for (const [tag, w, h] of sizes) {
  for (const admin of [false, true]) {
    const { ctx, page } = await mk(tag + (admin ? 'a' : ''), w, h, admin)
    for (const route of admin ? adminRoutes : publicRoutes) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' })
      // scroll down in steps so scroll-reveal animations have played, then back to the top
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) } scrollTo(0, 0) })
      await page.waitForTimeout(700)
      const r = await page.evaluate(inPage)
      const over = await page.evaluate(() => ({ o: document.documentElement.scrollWidth > innerWidth + 1, b: document.body.scrollWidth > innerWidth + 1 }))
      if (over.o || over.b) add('OVERFLOW', route, 'page scrolls sideways', tag)
      for (const c of r.contrast) add('CONTRAST', route, c, tag)
      for (const c of r.noLabel) add('NO-LABEL', route, c, tag)
      for (const c of r.noAlt) add('NO-ALT', route, c, tag)
      for (const c of r.badImg) add('BROKEN-IMG', route, c, tag)
      for (const c of r.dupIds) add('DUP-ID', route, c, tag)
      for (const c of r.rowOverflow) add('CLIPPED-TEXT', route, c, tag)
      for (const c of r.small) add('SMALL-TARGET', route, c, tag)
      if (SHOTS && ['360', '1440', '768'].includes(tag)) {
        const name = (admin ? 'admin' : 'shop') + '-' + (route.replace(/[^a-z0-9]+/gi, '_') || 'home').slice(0, 40) + '-' + tag + '.png'
        await page.screenshot({ path: path.join(SHOTS, name), fullPage: true })
      }
    }
    await ctx.close()
  }
}

// keyboard: every control on the main pages must show a visible focus indicator
{
  const { ctx, page } = await mk('kbd', 1280, 800, false)
  for (const route of ['/', '/products', `/products/${pid(2)}`, '/services', '/contact', '/login', '/checkout']) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' }); await page.waitForTimeout(300)
    const seen = new Set()
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press('Tab')
      const r = await page.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null
        const cs = getComputedStyle(e), b = e.getBoundingClientRect()
        const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && cs.outlineColor !== 'rgba(0, 0, 0, 0)'
        const shadow = cs.boxShadow && cs.boxShadow !== 'none'
        // a focus ring on a parent that contains the control (e.g. the search box) counts
        const wrap = e.closest('[class*="focus-within"]')
        const visible = b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'
        return { key: e.tagName + (e.getAttribute('aria-label') || e.textContent || e.name || e.id || '').trim().slice(0, 30), ok: outline || shadow || !!wrap, visible, desc: e.outerHTML.slice(0, 110) }
      })
      if (!r || !r.visible || seen.has(r.key)) continue
      seen.add(r.key)
      if (!r.ok) add('NO-FOCUS-RING', route, r.desc, 'kbd')
    }
  }
  await ctx.close()
}

// dialogs: role + label, focus moves inside, Escape closes, focus returns to the opener
async function dialogCheck(page, tag, label, open, closeKey = 'Escape') {
  const ok = await open().then(() => true, () => false)
  if (!ok) return add('DIALOG-SKIP', label, 'could not open', tag)
  await page.waitForTimeout(450)
  const d = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]'); if (!dlg) return null
    return { modal: dlg.getAttribute('aria-modal'), name: dlg.getAttribute('aria-label') || dlg.getAttribute('aria-labelledby'), inside: dlg.contains(document.activeElement), tag: document.activeElement?.tagName }
  })
  if (!d) return add('DIALOG', label, 'no role=dialog found after opening', tag)
  if (d.modal !== 'true') add('DIALOG', label, 'missing aria-modal', tag)
  if (!d.name) add('DIALOG', label, 'no accessible name', tag)
  if (!d.inside) add('DIALOG', label, `focus did not move into the dialog (on ${d.tag})`, tag)
  // Tab many times: focus must stay inside
  let leaked = false
  for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))) { leaked = true; break } }
  if (leaked) add('DIALOG', label, 'Tab moves focus out of the open dialog', tag)
  await page.keyboard.press(closeKey); await page.waitForTimeout(450)
  if (await page.locator('[role="dialog"]').count()) add('DIALOG', label, 'Escape did not close it', tag)
}
for (const [tag, w, h] of [['390', 390, 844], ['1440', 1440, 900]]) {
  const { ctx, page } = await mk('dlg' + tag, w, h, false)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await dialogCheck(page, tag, 'cart drawer', () => page.getByRole('button', { name: /cart/i }).first().click({ timeout: 3000 }))
  if (w < 768) { await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await dialogCheck(page, tag, 'mobile menu', () => page.getByRole('button', { name: /menu/i }).first().click({ timeout: 3000 })) }
  await page.goto(BASE + '/products', { waitUntil: 'networkidle' })
  if (w < 1024) await dialogCheck(page, tag, 'filter sheet', () => page.getByRole('button', { name: /filter/i }).first().click({ timeout: 3000 }))
  await dialogCheck(page, tag, 'quick view', () => page.locator('[data-testid="card-quick"], button[aria-label*="Quick view" i]').first().click({ timeout: 3000, force: true }))
  await page.goto(BASE + '/services', { waitUntil: 'networkidle' })
  await dialogCheck(page, tag, 'service modal', () => page.getByRole('button', { name: /book|details|view/i }).first().click({ timeout: 3000 }))
  await page.goto(BASE + `/products/${pid(1)}`, { waitUntil: 'networkidle' })
  await dialogCheck(page, tag, 'product photo viewer', () => page.getByTestId('gallery-main').first().click({ timeout: 3000 }))
  await ctx.close()
}
{
  const { ctx, page } = await mk('dlga', 390, 844, true)
  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' })
  await dialogCheck(page, '390', 'admin add product', () => page.getByRole('button', { name: /add product|new product|add/i }).first().click({ timeout: 3000 }))
  await page.goto(BASE + '/admin/dashboard', { waitUntil: 'networkidle' })
  await dialogCheck(page, '390', 'admin menu', () => page.getByRole('button', { name: /menu/i }).first().click({ timeout: 3000 }))
  await ctx.close()
}

// focus returns to the opener, form errors are tied to their fields, the 404 page has a heading
for (const [tag, w, h] of [['390', 390, 844], ['1440', 1440, 900]]) {
  const { ctx, page } = await mk('misc' + tag, w, h, false)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Cart' }).first().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
  await page.keyboard.press('Escape'); await page.waitForTimeout(500)
  if (!(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Cart'))) add('FOCUS-RETURN', 'cart drawer', 'focus not returned to the Cart button', tag)
  if (w < 768) {
    await page.getByRole('button', { name: 'Open menu' }).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
    if (!(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Close menu'))) add('FOCUS-RETURN', 'mobile menu', 'focus did not move to Close', tag)
    await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    if (!(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Open menu'))) add('FOCUS-RETURN', 'mobile menu', 'focus not returned to the menu button', tag)
  }
  await page.goto(BASE + '/contact', { waitUntil: 'networkidle' })
  await page.locator('form:has(#c-name)').getByRole('button', { name: /send/i }).click(); await page.waitForTimeout(300)
  const f = await page.evaluate(() => [...document.querySelectorAll('#c-name,#c-phone,#c-msg')].map((e) => ({ id: e.id, inv: e.getAttribute('aria-invalid'), d: e.getAttribute('aria-describedby'), target: !!document.getElementById(e.getAttribute('aria-describedby') || '-') })))
  for (const x of f) if (x.inv !== 'true' || !x.target) add('FORM-ERROR', '/contact', `${x.id} error not linked (aria-invalid=${x.inv}, describedby=${x.d})`, tag)
  await page.goto(BASE + '/nope-404', { waitUntil: 'networkidle' })
  if ((await page.locator('h1').count()) !== 1) add('HEADING', '/nope-404', 'expected exactly one h1', tag)
  await ctx.close()
}

await browser.close(); server.close()
const rows = Object.entries(agg).map(([k, v]) => `${k}   [${[...v].join(',')}]`).sort()
const byKind = {}; for (const r of rows) (byKind[r.split(' | ')[0]] ||= []).push(r)
for (const [k, v] of Object.entries(byKind)) console.log(`\n== ${k} (${v.length})\n` + v.slice(0, 40).join('\n') + (v.length > 40 ? `\n... +${v.length - 40} more` : ''))
const uniq = [...new Set(problems)]
console.log(`\n== CONSOLE / NETWORK (${uniq.length})\n` + uniq.join('\n'))
process.exit(rows.length || uniq.length ? 1 : 0)
