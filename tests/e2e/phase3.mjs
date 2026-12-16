// Phase 3 interaction test: listing page, filters, sort, view toggle, mobile filter sheet, search suggestions, recent searches,
// results / no-results pages, recently viewed, skeletons, empty + error states.
//   VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_ANON_KEY=mock npx vite build --outDir dist-e2e && node tests/e2e/phase3.mjs
// (needs Playwright: set NODE_PATH to a folder that contains it)
// Expected numbers are computed here from the raw mock rows with plain array code, NOT with the app's own filter functions.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handle, HOST, products as raw, categories } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = path.resolve('dist-e2e')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
const server = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]))
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html')
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(4176, r))
const BASE = 'http://localhost:4176'
const pid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
fs.mkdirSync('tests/e2e/shots', { recursive: true })

const pub = raw.filter((p) => p.is_published)                       // 29 products
const slugOf = (p) => categories.find((c) => c.id === p.category_id).slug
const N = (p) => Number(p.name.match(/Test Product (\d+)/)[1])
const set = (arr) => arr.map(N).sort((a, b) => a - b).join(',')

const browser = await chromium.launch()
const fails = [], passes = []
const ok = (c, m) => (c ? passes : fails).push(m)
const mk = async (w, h, { touch = false, route } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })
  const page = await ctx.newPage()
  await page.route(`${HOST}/**`, route ? (r) => route(r, handle) : handle)
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_NAME_NOT_RESOLVED|ERR_TUNNEL|ERR_CONNECTION|DevTools|Failed to load resource/.test(m.text())) fails.push(`console ${m.type()}: ${m.text().slice(0, 160)}`) })
  return page
}
const go = async (p, url) => { await p.goto(BASE + url, { waitUntil: 'networkidle' }); await p.waitForSelector('[data-testid="product-card"], [data-testid="no-results"]') }
const cards = (p) => p.locator('[data-testid="product-card"]')
const shownNums = async (p) => (await cards(p).allInnerTexts()).map((t) => Number(t.match(/Test Product (\d+)/)[1]))
const count = async (p) => Number((await p.getByTestId('product-count').innerText()).trim())
const side = (p) => p.locator('aside[aria-label="Filters"]')
const q = (p) => new URL(p.url()).searchParams
const ls = (p, k) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k)
const wait = (p, ms = 150) => p.waitForTimeout(ms)
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)

// ================= DESKTOP 1440 =================
{
  const p = await mk(1440, 900)
  await go(p, '/products')

  // ---- header, count, layout ----
  ok((await p.locator('h1').innerText()) === 'All Products', 'header: h1 "All Products"')
  ok((await count(p)) === 29, 'header: product count pill shows 29 (published only)')
  ok(/Showing\s*12\s*of\s*29/.test((await p.getByTestId('result-summary').innerText()).replace(/\s+/g, ' ')), 'toolbar: "Showing 12 of 29 products"')
  ok((await p.getByRole('navigation', { name: 'Breadcrumb' }).innerText()).includes('Products'), 'header: breadcrumb present')
  ok((await p.getByRole('navigation', { name: 'Product categories' }).getByRole('link').count()) === 10, 'category nav: All + 9 categories')
  ok((await cards(p).count()) === 12, 'grid: 12 cards on first load')
  const cols = await p.evaluate(() => { const g = document.querySelector('[data-testid="product-card"]').parentElement; return getComputedStyle(g).gridTemplateColumns.split(' ').length })
  ok(cols === 4, `grid: 4 columns at 1440px (${cols})`)
  await p.screenshot({ path: 'tests/e2e/shots/p3-desktop-listing.png' })

  // ---- load more ----
  await p.getByTestId('load-more').click(); await wait(p)
  ok((await cards(p).count()) === 24 && q(p).get('page') === '2', 'load more: 24 cards, ?page=2 in URL')
  ok(/Load More \(5 of 5 left\)/.test(await p.getByTestId('load-more').innerText()), 'load more: button says how many are left')
  await p.getByTestId('load-more').click(); await wait(p)
  ok((await cards(p).count()) === 29 && (await p.getByTestId('load-more').count()) === 0, 'load more: all 29 shown, button gone')
  await go(p, '/products?page=2')
  ok((await cards(p).count()) === 24, 'load more: reloading ?page=2 restores 24 cards (back button / shared link works)')

  // ---- sort ----
  await go(p, '/products')
  await p.locator('#sort').selectOption('price-asc'); await wait(p)
  const priceOf = (n) => pub.find((x) => N(x) === n).price
  let pr = (await shownNums(p)).map(priceOf)
  ok(pr.length === 12 && pr.every((v, i) => !i || v >= pr[i - 1]) && pr[0] === 199, `sort: price low->high (${pr.slice(0, 4)})`)
  ok(q(p).get('sort') === 'price-asc', 'sort: kept in URL')
  await p.locator('#sort').selectOption('price-desc'); await wait(p)
  pr = (await shownNums(p)).map(priceOf)
  ok(pr.every((v, i) => !i || v <= pr[i - 1]) && pr[0] === Math.max(...pub.map((x) => x.price)), 'sort: price high->low')
  await p.locator('#sort').selectOption('rating'); await wait(p)
  ok((await shownNums(p)).slice(0, 2).join() === '2,3', 'sort: top rated puts 4.5★ then 3.8★ first')
  await p.locator('#sort').selectOption('popular'); await wait(p)
  ok((await shownNums(p)).slice(0, 4).join() === '1,2,3,4', 'sort: popularity (sold 10,9,8,7)')
  await p.locator('#sort').selectOption('discount'); await wait(p)
  const disc = (n) => { const x = pub.find((y) => N(y) === n); return x.discount_pct }
  const dd = (await shownNums(p)).map(disc)
  ok(dd.every((v, i) => !i || v <= dd[i - 1]) && dd[0] === Math.max(...pub.map((x) => x.discount_pct)), `sort: biggest discount first (${dd.slice(0, 4)}%)`)
  await p.locator('#sort').selectOption('newest'); await wait(p)
  ok((await shownNums(p)).slice(0, 3).join() === '1,2,3', 'sort: newest')

  // ---- grid / list toggle ----
  await go(p, '/products')
  const w0 = await cards(p).first().evaluate((e) => e.getBoundingClientRect().width)
  await p.getByRole('button', { name: 'List view' }).click(); await wait(p, 300)
  const w1 = await cards(p).first().evaluate((e) => e.getBoundingClientRect().width), h1 = await cards(p).first().evaluate((e) => e.getBoundingClientRect().height)
  ok(w1 > w0 * 2.5 && h1 < w1 / 2, `view: list view makes full-width rows (${Math.round(w0)}px -> ${Math.round(w1)}px wide, ${Math.round(h1)}px tall)`)
  ok((await p.getByRole('button', { name: 'List view' }).getAttribute('aria-pressed')) === 'true', 'view: aria-pressed on List')
  ok((await cards(p).first().getByTestId('card-add').count()) === 1 && (await cards(p).first().getByTestId('card-quick').count()) === 1, 'view: list rows reuse the card (add to cart + quick view)')
  await p.screenshot({ path: 'tests/e2e/shots/p3-desktop-list.png' })
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('[data-testid="product-card"]')
  ok((await p.getByRole('button', { name: 'List view' }).getAttribute('aria-pressed')) === 'true' && (await p.evaluate(() => localStorage.getItem('rk-listing-view'))) === 'list', 'view: choice is remembered after reload')
  await p.getByRole('button', { name: 'Grid view' }).click()

  // ---- filters: each one alone ----
  const expectIds = (fn) => set(pub.filter(fn))
  // category (sidebar radio)
  await side(p).getByRole('radio', { name: /^Chargers/ }).check(); await wait(p)
  ok((await count(p)) === pub.filter((x) => slugOf(x) === 'chargers').length && q(p).get('category') === 'chargers', `filter: category Chargers -> ${await count(p)}`)
  ok((await p.getByTestId('filter-chip').allInnerTexts()).join('|') === 'Chargers', 'chips: category chip shown')
  ok((await p.locator('h1').innerText()) === 'Chargers', 'header: h1 becomes the category name')
  // brand (checkbox) combines with category
  await side(p).getByRole('checkbox', { name: /^Samsung/ }).check(); await wait(p)
  const exp2 = pub.filter((x) => slugOf(x) === 'chargers' && x.brand === 'Samsung')
  ok((await count(p)) === exp2.length && set(exp2) === (await shownNums(p)).sort((a, b) => a - b).join(','), `filter: Chargers + Samsung -> ${exp2.length} (${set(exp2)})`)
  ok((await p.getByTestId('filter-chip').count()) === 2, 'chips: two chips (category + brand)')
  // price (typed) keeps the other filters
  await side(p).getByLabel('Minimum price in rupees').fill('300'); await side(p).getByLabel('Maximum price in rupees').fill('800'); await p.waitForTimeout(900)
  ok(q(p).get('category') === 'chargers' && q(p).getAll('brand').join() === 'Samsung' && q(p).get('min') === '300' && q(p).get('max') === '800', 'filter: typing a price keeps category + brand (URL has all four)')
  // remove ONE chip -> the others stay
  await p.getByRole('button', { name: 'Remove filter: Samsung' }).click(); await wait(p)
  ok(q(p).getAll('brand').length === 0 && q(p).get('category') === 'chargers' && q(p).get('min') === '300', 'chips: removing the brand chip leaves category + price')
  const exp3 = pub.filter((x) => slugOf(x) === 'chargers' && x.price >= 300 && x.price <= 800)
  ok((await count(p)) === exp3.length, `filter: Chargers + ₹300-₹800 -> ${exp3.length}`)
  // clear all
  await p.getByRole('button', { name: 'Clear All Filters' }).click(); await wait(p)
  ok(new URL(p.url()).search === '' && (await count(p)) === 29 && (await p.getByTestId('filter-chip').count()) === 0, 'chips: Clear All Filters resets everything')
  ok((await side(p).getByLabel('Minimum price in rupees').inputValue()) === '' && (await side(p).getByRole('radio', { name: /^All categories/ }).isChecked()), 'chips: sidebar controls reset too')

  // brand alone, multiple brands (OR)
  await side(p).getByRole('checkbox', { name: /^Mi\b/ }).check(); await wait(p)
  ok((await count(p)) === pub.filter((x) => x.brand === 'Mi').length, 'filter: brand Mi')
  await side(p).getByRole('checkbox', { name: /^Boat/ }).check(); await wait(p)
  ok((await count(p)) === pub.filter((x) => ['Mi', 'Boat'].includes(x.brand)).length, 'filter: brands Mi + Boat are OR-ed')
  await p.getByRole('button', { name: 'Clear All Filters' }).click(); await wait(p)

  // price: reversed range is swapped on blur; presets
  await side(p).getByLabel('Minimum price in rupees').fill('2000'); await side(p).getByLabel('Maximum price in rupees').fill('500'); await side(p).getByLabel('Maximum price in rupees').blur(); await wait(p, 300)
  const sw = pub.filter((x) => x.price >= 500 && x.price <= 2000)
  ok((await count(p)) === sw.length && q(p).get('min') === '500' && q(p).get('max') === '2000', `price: min 2000 / max 500 is swapped to ₹500–₹2,000 (${sw.length})`)
  await p.getByRole('button', { name: 'Clear All Filters' }).click(); await wait(p)
  await side(p).getByRole('button', { name: 'Under ₹500' }).click(); await wait(p)
  ok((await count(p)) === pub.filter((x) => x.price <= 500).length && (await p.getByTestId('filter-chip').first().innerText()) === 'Under ₹500', 'price: preset "Under ₹500" + chip text')
  await side(p).getByRole('button', { name: 'Under ₹500' }).click(); await wait(p)
  ok((await count(p)) === 29, 'price: clicking the active preset again turns it off')
  await side(p).getByLabel('Maximum price in rupees').fill('12abc'); ok((await side(p).getByLabel('Maximum price in rupees').inputValue()) === '12', 'price: letters are not accepted')
  await side(p).getByLabel('Maximum price in rupees').fill(''); await side(p).getByLabel('Maximum price in rupees').blur(); await wait(p, 900)

  // rating / stock / discount
  await side(p).getByRole('radio', { name: /^4★/ }).check(); await wait(p)
  ok((await count(p)) === 1 && (await shownNums(p)).join() === '2', 'filter: rating 4★ & above -> only product 2 (4.5★)')
  await side(p).getByRole('radio', { name: /^3★/ }).check(); await wait(p)
  ok((await count(p)) === 2, 'filter: rating 3★ & above -> products 2 and 3')
  await side(p).getByRole('radio', { name: /^Any rating/ }).check(); await wait(p)
  await side(p).getByRole('checkbox', { name: /^In stock only/ }).check(); await wait(p)
  ok((await count(p)) === pub.filter((x) => x.stock > 0).length && !(await shownNums(p)).includes(5), 'filter: in stock only hides the out-of-stock product 5')
  await side(p).getByRole('checkbox', { name: /^In stock only/ }).uncheck(); await wait(p)
  await side(p).getByRole('radio', { name: /^25% off/ }).check(); await wait(p)
  const e25 = pub.filter((x) => x.discount_pct >= 25)
  ok((await count(p)) === e25.length && e25.length > 0, `filter: 25% off or more -> ${e25.length}`)
  ok((await p.getByTestId('filter-chip').first().innerText()) === '25% off or more', 'chips: discount chip text')
  await p.getByRole('button', { name: 'Clear All Filters' }).click(); await wait(p)

  // all together
  await go(p, '/products?category=cables&brand=Mi&brand=Boat&min=100&max=5000&stock=in&discount=10&sort=price-asc')
  const all = pub.filter((x) => slugOf(x) === 'cables' && ['Mi', 'Boat'].includes(x.brand) && x.price >= 100 && x.price <= 5000 && x.stock > 0 && x.discount_pct >= 10)
  ok((await count(p)) === all.length, `filter: 6 filters from a shared URL combine (${all.length} match)`); ok(all.length >= 1, 'filter: that combination matches something (so the check is not a vacuous 0 = 0)')
  ok((await p.getByTestId('filter-chip').count()) === 6, 'chips: 6 chips for 6 active filters (brand counts twice)')
  ok((await side(p).getByRole('checkbox', { name: /^Mi\b/ }).isChecked()) && (await side(p).getByRole('checkbox', { name: /^In stock only/ }).isChecked()), 'filter: controls reflect the URL')
  // facet counts follow the other filters
  const chargersTxt = await side(p).getByRole('radio', { name: /^Cables/ }).locator('xpath=..').innerText()
  ok(Number(chargersTxt.match(/(\d+)\s*$/)[1]) === all.length, 'facets: category count follows brand/price/stock/discount filters')
  
  // category navigation chips keep other filters + sort
  await go(p, '/products?brand=Mi&sort=price-asc')
  await p.getByRole('navigation', { name: 'Product categories' }).getByRole('link', { name: /^Chargers/ }).click(); await wait(p)
  ok(q(p).get('category') === 'chargers' && q(p).getAll('brand').join() === 'Mi' && q(p).get('sort') === 'price-asc', 'category nav: switching category keeps brand + sort')
  const zero = await p.getByRole('navigation', { name: 'Product categories' }).locator('[aria-disabled="true"]').count()
  ok(zero > 0, `category nav: categories with no matches are disabled (${zero})`)

  // pre-existing URLs
  await go(p, '/products?category=chargers&max=1000&rating=0&sort=discount')
  ok((await count(p)) === pub.filter((x) => slugOf(x) === 'chargers' && x.price <= 1000).length, 'compat: old ?category&max&sort links still work')
  await go(p, '/products?min=-5&max=abc&rating=99&sort=evil&page=-3&discount=0')
  ok((await count(p)) === 29, 'robust: junk URL values are ignored')
  await p.close()
}

// ================= SEARCH (desktop) =================
{
  const p = await mk(1440, 900)
  await go(p, '/products')
  const box = p.getByRole('combobox', { name: 'Search products' }).first()
  await box.click()
  ok(await p.getByRole('listbox').isVisible() && /popular categories/i.test(await p.getByRole('listbox').innerText()), 'search: empty box shows popular categories')
  ok(!/recent searches/i.test(await p.getByRole('listbox').innerText()), 'search: no "Recent searches" before any search')

  await box.fill('boat'); await wait(p, 300)
  const list = await p.getByRole('listbox').innerText()
  ok(/brands/i.test(list) && /products/i.test(list), 'search: brand + product sections while typing')
  ok((await p.getByRole('listbox').locator('mark').count()) > 0, 'search: matched text is highlighted')
  ok(/See all results for “boat”/.test(list), 'search: "See all results" row')
  const shownProducts = (await p.getByRole('listbox').getByRole('option').allInnerTexts()).filter((t) => /Test Product/.test(t)).length
  ok(shownProducts === 6, `search: at most 6 product suggestions (${shownProducts})`)
  await box.press('Enter'); await p.waitForURL(/q=boat/); await p.waitForSelector('[data-testid="product-card"]')
  const boatN = pub.filter((x) => x.brand === 'Boat').length
  ok((await count(p)) === boatN && (await p.locator('h1').innerText()) === 'Results for “boat”', `search: Enter opens the results page (${boatN} Boat products)`)
  ok((await box.inputValue()) === 'boat', 'search: box keeps the search text on the results page')
  ok((await ls(p, 'rk-recent-searches')).join() === 'boat', 'recent: submitted search saved to localStorage')

  // refine with filters while searching
  await side(p).getByRole('radio', { name: /^Earphones/ }).check(); await wait(p)
  const boatEar = pub.filter((x) => x.brand === 'Boat' && slugOf(x) === 'earphones').length
  ok(q(p).get('q') === 'boat' && q(p).get('category') === 'earphones' && (await count(p)) === boatEar && boatEar > 0, `search: a category filter keeps the search text (${boatEar} Boat earphones)`)
  await p.getByRole('button', { name: 'Remove filter: Earphones' }).click(); await wait(p)
  ok(q(p).get('q') === 'boat' && !q(p).has('category') && (await count(p)) === boatN, 'search: removing the category chip keeps the search')

  // clear search (X) on the results page removes only q
  await go(p, '/products?q=boat&brand=Boat&sort=price-asc')
  await p.getByRole('button', { name: 'Clear search' }).first().click(); await wait(p, 300)
  ok(!q(p).has('q') && q(p).getAll('brand').join() === 'Boat' && q(p).get('sort') === 'price-asc' && (await box.inputValue()) === '', 'clear search: X empties the box and removes only ?q (filters + sort stay)')
  ok((await count(p)) === boatN, 'clear search: results update')

  // recent searches: list, pick, remove, clear all
  await box.fill('zzzz'); await box.press('Enter'); await p.waitForSelector('[data-testid="no-results"]')
  await p.getByRole('button', { name: 'Clear search' }).first().click(); await wait(p, 200)
  await box.click(); await box.fill(''); await wait(p, 200)
  const rec = await p.getByRole('listbox').innerText()
  ok(/recent searches/i.test(rec) && /zzzz/.test(rec) && /boat/.test(rec), 'recent: dropdown lists recent searches (newest first)')
  ok((await ls(p, 'rk-recent-searches')).join() === 'zzzz,boat', 'recent: order is newest first')
  await p.getByRole('button', { name: /Remove “zzzz”/ }).click(); await wait(p, 100)
  ok((await ls(p, 'rk-recent-searches')).join() === 'boat' && !/zzzz/.test(await p.getByRole('listbox').innerText()), 'recent: single entry can be removed')
  await p.getByRole('option', { name: /boat/ }).first().click(); await p.waitForURL(/q=boat/)
  ok(true, 'recent: clicking an entry searches it')
  await box.click(); await box.fill(''); await p.getByRole('button', { name: 'Clear all', exact: true }).click(); await wait(p, 100)
  ok(((await ls(p, 'rk-recent-searches')) || []).length === 0, 'recent: Clear all empties the list')
  await box.press('Escape')

  // results page: multi-word, SKU, category name, no results
  await go(p, '/products?q=test%20product%2012')
  ok((await count(p)) === 1 && (await shownNums(p)).join() === '12', 'search: multi-word + number finds exactly product 12')
  await go(p, '/products?q=sku-7')
  ok((await shownNums(p))[0] === 7 && (await count(p)) === 3, 'search: exact SKU ranks first (7, then partial matches 17, 27)')
  await go(p, '/products?q=chargers')
  ok((await count(p)) === pub.filter((x) => slugOf(x) === 'chargers').length, 'search: matches category names')
  await go(p, '/products?q=PRODUCT%20ZZZ')
  const nr = p.getByTestId('no-results')
  ok(await nr.isVisible() && /No results for “PRODUCT ZZZ”/.test(await nr.innerText()), 'no results: title echoes the search')
  ok(/try searching for/i.test(await nr.innerText()) && (await nr.getByRole('button', { name: /^product/i }).count()) === 1, 'no results: suggests the single word that does match')
  ok((await nr.getByRole('link', { name: 'View all products' }).count()) === 1 && (await nr.getByRole('link').count()) === 7, 'no results: links to all products and categories')
  await p.screenshot({ path: 'tests/e2e/shots/p3-no-results.png' })
  await nr.getByRole('button', { name: /^product/i }).click(); await p.waitForSelector('[data-testid="product-card"]')
  ok((await count(p)) === 29 && q(p).get('q') === 'product', 'no results: tapping the suggested word searches it')
  // no results caused by filters only
  await go(p, '/products?category=chargers&max=100')
  ok(/No products match your filters/.test(await p.getByTestId('no-results').innerText()), 'no results: filter-only message')
  await p.getByTestId('no-results').getByRole('button', { name: 'Clear all filters' }).click(); await wait(p)
  ok((await count(p)) === 29, 'no results: "Clear all filters" restores the list')
  // suggestion keyboard nav + search injection safety
  await box.click(); await box.fill('test'); await wait(p, 300)
  await box.press('ArrowDown'); await box.press('ArrowDown')
  ok((await box.getAttribute('aria-activedescendant')) !== null, 'search: arrow keys move the active option (aria-activedescendant)')
  await box.press('Escape'); ok(!(await p.getByRole('listbox').count()), 'search: Escape closes suggestions')
  await box.fill('<img src=x onerror=alert(1)> (a|b) %_'); await box.press('Enter'); await p.waitForSelector('[data-testid="no-results"]')
  ok(true, 'search: special characters do not break the page')
  await p.close()
}

// ================= RECENTLY VIEWED =================
{
  const p = await mk(1440, 900)
  await go(p, '/products')
  ok((await p.getByTestId('recently-viewed').count()) === 0, 'recently viewed: hidden with no history')
  for (const n of [1, 2, 3, 2]) { await p.goto(BASE + `/products/${pid(n)}`, { waitUntil: 'networkidle' }); await p.waitForSelector('h1') }
  ok((await ls(p, 'rk-recently-viewed')).map((x) => Number(x.slice(-3))).join() === '2,3,1', 'recently viewed: newest first, no duplicates (2,3,1)')
  const onPdp = p.getByTestId('recently-viewed')
  await onPdp.waitFor()
  const pdpNames = (await onPdp.locator('[data-testid="product-card"]').allInnerTexts()).map((t) => Number(t.match(/Test Product (\d+)/)[1]))
  ok(pdpNames.join() === '3,1', `recently viewed: product page lists the others, not itself (${pdpNames})`)
  await go(p, '/products')
  const rv = p.getByTestId('recently-viewed'); await rv.waitFor()
  const rvNames = (await rv.locator('[data-testid="product-card"]').allInnerTexts()).map((t) => Number(t.match(/Test Product (\d+)/)[1]))
  ok(rvNames.join() === '2,3,1', `recently viewed: listing page shows 2,3,1 (${rvNames})`)
  ok(await rv.locator('[data-testid="card-add"]').first().isVisible(), 'recently viewed: reuses product cards')
  await p.screenshot({ path: 'tests/e2e/shots/p3-recently-viewed.png', fullPage: true })
  await p.getByRole('button', { name: 'Clear history' }).click(); await wait(p)
  ok((await p.getByTestId('recently-viewed').count()) === 0 && ((await ls(p, 'rk-recently-viewed')) || []).length === 0, 'recently viewed: Clear history removes it')
  // a deleted / unknown id is skipped quietly
  await p.evaluate((ids) => localStorage.setItem('rk-recently-viewed', JSON.stringify(ids)), ['not-a-uuid', pid(9)])
  await go(p, '/products'); await p.getByTestId('recently-viewed').waitFor()
  ok((await p.getByTestId('recently-viewed').locator('[data-testid="product-card"]').count()) === 1, 'recently viewed: unknown ids are ignored')
  await p.close()
}

// ================= MOBILE 390 =================
{
  const p = await mk(390, 844, { touch: true })
  await go(p, '/products')
  ok(!(await side(p).isVisible()), 'mobile: sidebar is hidden')
  ok(!(await overflow(p)), 'mobile: no horizontal overflow on the listing')
  const mcols = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="product-card"]').parentElement).gridTemplateColumns.split(' ').length)
  ok(mcols === 2, `mobile: 2-column grid (${mcols})`)
  await p.screenshot({ path: 'tests/e2e/shots/p3-mobile-listing.png' })
  const fb = p.getByRole('button', { name: /^Filters/ })
  await fb.click(); const sheet = p.getByTestId('filter-sheet'); await sheet.waitFor(); await wait(p, 500)   // let the slide-in finish
  ok(await sheet.isVisible() && (await sheet.getByRole('button', { name: 'Apply Filters' }).count()) === 1 && (await sheet.getByRole('button', { name: 'Clear Filters' }).count()) === 1, 'sheet: opens with Apply Filters + Clear Filters')
  ok((await sheet.evaluate((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.bottom - innerHeight) < 2 && r.width === innerWidth })), 'sheet: docked to the bottom, full width')
  ok((await p.evaluate(() => document.body.style.overflow)) === 'hidden', 'sheet: page behind does not scroll')
  ok(/29 results/.test(await sheet.getByRole('button', { name: /Apply Filters/ }).innerText()), 'sheet: Apply button shows the live result count (29)')
  await p.screenshot({ path: 'tests/e2e/shots/p3-mobile-sheet.png' })
  // draft: nothing changes behind the sheet until Apply
  await sheet.getByRole('checkbox', { name: /^Samsung/ }).check()
  await sheet.getByLabel('Maximum price in rupees').fill('1500')
  const exp = pub.filter((x) => x.brand === 'Samsung' && x.price <= 1500)
  ok(new RegExp(`${exp.length} results?`).test(await sheet.getByRole('button', { name: /Apply Filters/ }).innerText()), `sheet: count updates live from the draft (${exp.length})`)
  ok(new URL(p.url()).search === '' && (await count(p)) === 29, 'sheet: URL and results unchanged before Apply')
  // clear in the sheet only affects the draft
  await sheet.getByRole('button', { name: 'Clear Filters' }).click()
  ok(!(await sheet.getByRole('checkbox', { name: /^Samsung/ }).isChecked()) && (await sheet.getByLabel('Maximum price in rupees').inputValue()) === '', 'sheet: Clear Filters resets the draft controls')
  ok(await sheet.getByRole('button', { name: 'Clear Filters' }).isDisabled(), 'sheet: Clear is disabled when nothing is selected')
  await sheet.getByRole('checkbox', { name: /^Samsung/ }).check(); await sheet.getByLabel('Maximum price in rupees').fill('1500')
  const slug0 = slugOf(exp[0]), name0 = categories.find((c) => c.slug === slug0).name
  const disabledCat = categories.find((c) => !exp.some((x) => slugOf(x) === c.slug))
  ok(await sheet.getByRole('radio', { name: new RegExp('^' + disabledCat.name) }).isDisabled(), `sheet: category with no matches (${disabledCat.name}) is disabled`)
  await sheet.getByRole('radio', { name: new RegExp('^' + name0) }).check()
  const expCat = exp.filter((x) => slugOf(x) === slug0).length
  ok(new RegExp(`${expCat} results?`).test(await sheet.getByRole('button', { name: /Apply Filters/ }).innerText()), `sheet: adding a category narrows the live count (${expCat})`)
  await sheet.getByRole('radio', { name: /^All categories/ }).check()
  await sheet.getByRole('button', { name: /Apply Filters/ }).click(); await wait(p, 400)
  ok(!(await p.getByTestId('filter-sheet').count()), 'sheet: Apply closes it')
  ok(q(p).getAll('brand').join() === 'Samsung' && q(p).get('max') === '1500' && (await count(p)) === exp.length, `sheet: Apply commits filters (${exp.length} results)`)
  ok((await p.getByTestId('filter-chip').count()) === 2, 'mobile: chips show Samsung + price')
  ok((await fb.innerText()).includes('2'), 'mobile: Filters button shows a badge with the active count (2)')
  // re-open: draft starts from applied; close with X discards edits
  await fb.click(); await sheet.waitFor()
  ok(await sheet.getByRole('checkbox', { name: /^Samsung/ }).isChecked() && (await sheet.getByLabel('Maximum price in rupees').inputValue()) === '1500', 'sheet: re-opening starts from the applied filters')
  await sheet.getByRole('checkbox', { name: /^Samsung/ }).uncheck()
  await sheet.getByRole('button', { name: 'Close filters' }).click(); await wait(p, 200)
  ok((await count(p)) === exp.length && q(p).getAll('brand').join() === 'Samsung', 'sheet: closing with X discards unapplied edits')
  ok(await p.evaluate(() => document.body.style.overflow !== 'hidden'), 'sheet: page scroll restored after closing')
  await fb.click(); await sheet.waitFor(); await p.keyboard.press('Escape'); await wait(p, 200)
  ok(!(await p.getByTestId('filter-sheet').count()), 'sheet: Escape closes it')
  ok(await p.evaluate(() => document.activeElement?.textContent?.includes('Filters')), 'sheet: focus returns to the Filters button')
  await p.getByRole('button', { name: 'Clear All Filters' }).click(); await wait(p)
  ok((await count(p)) === 29, 'mobile: Clear All Filters')
  // toolbar usable on a phone
  await p.locator('#sort').selectOption('price-desc'); await wait(p)
  ok((await shownNums(p)).map((n) => pub.find((x) => N(x) === n).price)[0] === Math.max(...pub.map((x) => x.price)), 'mobile: sort works')
  await p.getByRole('button', { name: 'List view' }).click(); await wait(p, 300)
  ok(!(await overflow(p)), 'mobile: list view has no horizontal overflow')
  await p.screenshot({ path: 'tests/e2e/shots/p3-mobile-list.png' })
  // mobile search box + results
  const mbox = p.getByRole('combobox', { name: 'Search products' }).first()
  await mbox.fill('samsung'); await wait(p, 300)
  ok(/Samsung/.test(await p.getByRole('listbox').innerText()), 'mobile: search suggestions work')
  await mbox.press('Enter'); await p.waitForURL(/q=samsung/); await p.waitForSelector('[data-testid="product-card"]')
  ok((await count(p)) === pub.filter((x) => x.brand === 'Samsung').length, 'mobile: search results page')
  ok(!(await overflow(p)), 'mobile: no overflow on the search results page')
  await p.close()
}

// ================= NO HORIZONTAL OVERFLOW AT EVERY SIZE =================
for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  const p = await mk(w, h)
  for (const url of ['/products', '/products?q=boat&sort=price-asc', '/products?category=chargers&brand=Mi&stock=in', '/products?q=zzzz']) {
    await go(p, url)
    ok(!(await overflow(p)), `${w}px: no overflow ${url}`)
  }
  await p.getByRole('button', { name: 'List view' }).click().catch(() => {})
  await go(p, '/products'); ok(!(await overflow(p)), `${w}px: no overflow in list view`)
  await p.close()
}

// ================= LOADING, EMPTY, ERROR =================
{
  const slow = async (r, base) => { if (r.request().url().includes('/rest/v1/products')) await new Promise((x) => setTimeout(x, 1200)); return base(r) }
  const p = await mk(1440, 900, { route: slow })
  await p.goto(BASE + '/products')
  await p.waitForSelector('.animate-pulse', { timeout: 3000 })
  ok((await p.locator('.animate-pulse').count()) > 8, 'loading: skeleton cards + sidebar skeleton while products load')
  ok(!(await p.getByTestId('product-count').count()), 'loading: no fake product count while loading')
  await p.screenshot({ path: 'tests/e2e/shots/p3-skeleton.png' })
  await p.waitForSelector('[data-testid="product-card"]')
  ok((await p.locator('div.animate-pulse').count()) === 0, 'loading: skeletons disappear when data arrives')
  await p.close()

  const empty = async (r, base) => {
    const u = new URL(r.request().url())
    if (u.pathname === '/rest/v1/products') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', 'content-range': '*/0' }, body: '[]' })
    return base(r)
  }
  const e = await mk(1440, 900, { route: empty })
  await e.goto(BASE + '/products', { waitUntil: 'networkidle' })
  ok(/No products yet/.test(await e.locator('main').innerText()), 'empty: shop with no products shows "No products yet"')
  await e.screenshot({ path: 'tests/e2e/shots/p3-empty.png' })
  await e.close()

  let fail = true
  const flaky = async (r, base) => { if (new URL(r.request().url()).pathname === '/rest/v1/products' && fail) return r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"boom"}' }); return base(r) }
  const f = await mk(1440, 900, { route: flaky })
  await f.goto(BASE + '/products', { waitUntil: 'networkidle' })
  await f.getByText('Something went wrong').waitFor({ timeout: 15000 })
  ok(true, 'error: failed load shows "Something went wrong"')
  fail = false
  await f.getByRole('button', { name: 'Try again' }).click(); await f.waitForSelector('[data-testid="product-card"]')
  ok((await f.getByTestId('product-count').innerText()) === '29', 'error: "Try again" recovers')
  await f.close()
}

await browser.close(); server.close()
console.log(passes.map((m) => '  ✓ ' + m).join('\n'))
console.log(`\n${passes.length} passed, ${fails.length} failed`)
if (fails.length) { console.log('\nFAILURES:\n' + [...new Set(fails)].map((m) => '  ✗ ' + m).join('\n')); process.exit(1) }
