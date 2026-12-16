// Pure (no React, no network) filtering, searching and sorting for the storefront listing.
// Everything works on the product objects the app already loads (see mapProduct), so the same code drives
// the listing page, the facet counts, the filter chips and the search suggestions.

export const SORTS = {
  relevance: 'Relevance',
  'price-asc': 'Price: Low to High',
  'price-desc': 'Price: High to Low',
  newest: 'Newest Arrivals',
  popular: 'Popularity',
  discount: 'Biggest Discount',
  rating: 'Top Rated',
}
export const RATING_STEPS = [4, 3]
export const DISCOUNT_STEPS = [10, 25, 40, 50]
export const PRICE_PRESETS = [
  { label: 'Under ₹500', min: 0, max: 500 },
  { label: '₹500 – ₹1,000', min: 500, max: 1000 },
  { label: '₹1,000 – ₹5,000', min: 1000, max: 5000 },
  { label: '₹5,000 & above', min: 5000, max: 0 },
]

export const EMPTY_FILTERS = Object.freeze({ q: '', category: '', brands: [], min: 0, max: 0, rating: 0, inStock: false, discount: 0 })

// ---------- text helpers ----------
// Lower-case, punctuation becomes a space ("Type-C" -> "type c"), letters from any script (Hindi too) are kept.
export const normalize = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
export const terms = (q) => normalize(q).split(' ').filter(Boolean).slice(0, 8)

const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0 }

// ---------- URL <-> filters ----------
// The URL is the single source of truth, so back/forward, reload and shared links all restore the same view.
// Existing links keep working: ?q= ?category= ?sort= ?max= ?rating= ?page=
export function parseFilters(sp) {
  const rating = num(sp.get('rating')), discount = num(sp.get('discount'))
  return {
    q: (sp.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    category: sp.get('category') || '',
    brands: [...new Set(sp.getAll('brand').map((b) => b.trim()).filter(Boolean))],
    min: num(sp.get('min')), max: num(sp.get('max')),
    rating: rating >= 1 && rating <= 5 ? rating : 0,
    inStock: sp.get('stock') === 'in',
    discount: discount >= 1 && discount <= 99 ? discount : 0,
  }
}
export const parseSort = (sp) => (Object.hasOwn(SORTS, sp.get('sort')) ? sp.get('sort') : 'relevance')
export const parsePage = (sp) => Math.max(1, Math.min(500, parseInt(sp.get('page'), 10) || 1))

// Only non-default values are written, in a fixed order, so equal states give equal URLs.
export function toParams(f, { sort = 'relevance', page = 1 } = {}) {
  const sp = new URLSearchParams()
  if (f.q) sp.set('q', f.q)
  if (f.category) sp.set('category', f.category)
  f.brands.forEach((b) => sp.append('brand', b))
  if (f.min) sp.set('min', String(f.min))
  if (f.max) sp.set('max', String(f.max))
  if (f.rating) sp.set('rating', String(f.rating))
  if (f.inStock) sp.set('stock', 'in')
  if (f.discount) sp.set('discount', String(f.discount))
  if (sort && sort !== 'relevance') sp.set('sort', sort)
  if (page > 1) sp.set('page', String(page))
  return sp
}

// Min greater than max is swapped instead of silently returning nothing.
export const fixPrice = (f) => (f.min && f.max && f.min > f.max ? { ...f, min: f.max, max: f.min } : f)

// ---------- search ----------
const indexCache = new WeakMap()
function indexOf(p) {
  let ix = indexCache.get(p)
  if (!ix) {
    ix = { name: normalize(p.name), brand: normalize(p.brand), cat: normalize(p.categoryName), sku: normalize(p.sku) }
    ix.nameC = ix.name.replace(/ /g, ''); ix.all = `${ix.name} ${ix.brand} ${ix.cat} ${ix.sku}`.replace(/ /g, '')
    indexCache.set(p, ix)
  }
  return ix
}
const startsWord = (hay, t) => hay.startsWith(t) || hay.includes(' ' + t)

// Relevance of one product for the search text: 0 = not a match. EVERY word typed must match somewhere
// (name, brand, category or SKU), so "fast charger" finds "Fast Charger 20W" but not every charger.
export function searchScore(p, q) {
  const ts = Array.isArray(q) ? q : terms(q)
  if (!ts.length) return 1
  const ix = indexOf(p)
  let total = 0
  for (const t of ts) {
    let s = 0
    if (ix.name.startsWith(t)) s = 100
    else if (startsWord(ix.name, t)) s = 70
    else if (ix.name.includes(t)) s = 45
    else if (startsWord(ix.brand, t)) s = 35
    else if (startsWord(ix.cat, t)) s = 28
    else if (ix.sku.includes(t)) s = 22
    else if (ix.all.includes(t)) s = 10        // "powerbank" vs "power bank"
    if (!s) return 0
    total += s
  }
  const whole = ts.join(' ')
  if (ts.length > 1 && ix.name.includes(whole)) total += 40
  if (ix.sku && ix.sku === whole) total += 200                          // an exact SKU / model code always ranks first
  if (ix.name.startsWith(whole)) total += 50
  return total
}

// ---------- filtering ----------
const off = (p) => p.discountPct || 0

// `skip` lets facet counts ignore one filter ("how many per category, given everything except the category").
function passes(p, f, ts, skip) {
  if (!skip.has('q') && ts.length && !searchScore(p, ts)) return false
  if (!skip.has('category') && f.category && p.categorySlug !== f.category) return false
  if (!skip.has('brands') && f.brands.length && !f.brands.includes(p.brand)) return false
  if (!skip.has('price') && ((f.min && p.price < f.min) || (f.max && p.price > f.max))) return false
  if (!skip.has('rating') && f.rating && !(p.reviews > 0 && p.rating >= f.rating)) return false
  if (!skip.has('stock') && f.inStock && !(p.stock > 0)) return false
  if (!skip.has('discount') && f.discount && off(p) < f.discount) return false
  return true
}
export const applyFilters = (products, f, skip = []) => { const ts = terms(f.q), s = new Set(skip); return products.filter((p) => passes(p, f, ts, s)) }

// ---------- sorting ----------
const byNewest = (a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0)
export function sortProducts(list, sort, q = '') {
  const ts = terms(q)
  const cmp = {
    'price-asc': (a, b) => a.price - b.price || byNewest(a, b),
    'price-desc': (a, b) => b.price - a.price || byNewest(a, b),
    newest: byNewest,
    popular: (a, b) => b.sold - a.sold || b.reviews - a.reviews || byNewest(a, b),
    discount: (a, b) => off(b) - off(a) || byNewest(a, b),
    rating: (a, b) => (b.reviews > 0 ? b.rating : 0) - (a.reviews > 0 ? a.rating : 0) || b.reviews - a.reviews || byNewest(a, b),
  }[sort]
  if (cmp) return [...list].sort(cmp)
  if (!ts.length) return [...list].sort(byNewest)                       // "relevance" without a search = newest first
  const score = new Map(list.map((p) => [p.id, searchScore(p, ts)]))
  return [...list].sort((a, b) => score.get(b.id) - score.get(a.id) || b.sold - a.sold || byNewest(a, b))
}

// ---------- facets (counts shown next to each option) ----------
export function buildFacets(products, f) {
  const ts = terms(f.q)
  const count = (skip, pick, init = {}) => {
    const out = { ...init }, s = new Set(skip)
    for (const p of products) if (passes(p, f, ts, s)) pick(p, out)
    return out
  }
  const categories = count(['category'], (p, o) => { o[p.categorySlug] = (o[p.categorySlug] || 0) + 1 })
  const brands = count(['brands'], (p, o) => { if (p.brand) o[p.brand] = (o[p.brand] || 0) + 1 })
  const ratings = RATING_STEPS.map((n) => [n, count(['rating'], (p, o) => { if (p.reviews > 0 && p.rating >= n) o.n = (o.n || 0) + 1 }).n || 0])
  const discounts = DISCOUNT_STEPS.map((n) => [n, count(['discount'], (p, o) => { if (off(p) >= n) o.n = (o.n || 0) + 1 }).n || 0])
  const inStock = count(['stock'], (p, o) => { if (p.stock > 0) o.n = (o.n || 0) + 1 }).n || 0
  const prices = products.map((p) => p.price)
  return {
    categories, brands, inStock,
    ratings: Object.fromEntries(ratings), discounts: Object.fromEntries(discounts),
    allBrands: [...new Set(products.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    hasRatings: products.some((p) => p.reviews > 0),
    hasDiscounts: products.some((p) => off(p) > 0),
    minPrice: prices.length ? Math.floor(Math.min(...prices)) : 0,
    maxPrice: prices.length ? Math.ceil(Math.max(...prices)) : 0,
  }
}

// ---------- active filter chips ----------
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN')
export const priceLabel = (min, max) => (min && max ? `${inr(min)} – ${inr(max)}` : max ? `Under ${inr(max)}` : `${inr(min)} & above`)

export function activeChips(f, { categoryName = '' } = {}) {
  const c = []
  if (f.q) c.push({ id: 'q', label: `Search: “${f.q}”` })
  if (f.category) c.push({ id: 'category', label: categoryName || f.category })
  f.brands.forEach((b) => c.push({ id: 'brand:' + b, label: b }))
  if (f.min || f.max) c.push({ id: 'price', label: priceLabel(f.min, f.max) })
  if (f.rating) c.push({ id: 'rating', label: `${f.rating}★ & above` })
  if (f.inStock) c.push({ id: 'stock', label: 'In stock' })
  if (f.discount) c.push({ id: 'discount', label: `${f.discount}% off or more` })
  return c
}
export function removeChip(f, id) {
  if (id.startsWith('brand:')) return { ...f, brands: f.brands.filter((b) => b !== id.slice(6)) }
  switch (id) {
    case 'q': return { ...f, q: '' }
    case 'category': return { ...f, category: '' }
    case 'price': return { ...f, min: 0, max: 0 }
    case 'rating': return { ...f, rating: 0 }
    case 'stock': return { ...f, inStock: false }
    case 'discount': return { ...f, discount: 0 }
    default: return f
  }
}
// "Filters" = everything except the search text (the sheet's Clear button leaves the search alone).
export const clearFilterFields = (f) => ({ ...EMPTY_FILTERS, q: f.q })
export const countActiveFilters = (f) => activeChips({ ...f, q: '' }).length
export const hasAnyFilter = (f) => activeChips(f).length > 0

// ---------- search suggestions ----------
// Top matching products (best first) plus categories and brands whose name matches what was typed.
export function suggest(products, categories, q, { limit = 6 } = {}) {
  const ts = terms(q)
  if (!ts.length) return { products: [], categories: [], brands: [] }
  const scored = []
  for (const p of products) { const s = searchScore(p, ts); if (s) scored.push([s, p]) }
  scored.sort((a, b) => b[0] - a[0] || b[1].sold - a[1].sold || byNewest(a[1], b[1]))
  const whole = ts.join(' ')
  const brandSet = new Set(products.map((p) => p.brand).filter(Boolean))
  return {
    products: scored.slice(0, limit).map((x) => x[1]), total: scored.length,
    categories: categories.filter((c) => normalize(c.name).includes(whole)).slice(0, 3),
    brands: [...brandSet].filter((b) => normalize(b).includes(whole)).slice(0, 2),
  }
}

// For the no-results screen: single words of the search that DO match something, so the shopper can broaden it.
export function broaderSearches(products, q) {
  const ts = terms(q)
  if (ts.length < 2) return []
  return ts.map((t) => ({ term: t, n: products.reduce((n, p) => n + (searchScore(p, [t]) ? 1 : 0), 0) })).filter((x) => x.n > 0)
}

// Wraps matched text for highlighting: [{text, hit}]. Works on the original string so casing/punctuation are kept.
export function highlight(text, q) {
  const ts = terms(q).filter((t) => t.length > 0)
  const s = String(text ?? '')
  if (!ts.length) return [{ text: s, hit: false }]
  const esc = ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
  // one capture group: split() puts every match at an odd index
  return s.split(new RegExp(`(${esc.join('|')})`, 'iu')).map((text, i) => ({ text, hit: i % 2 === 1 })).filter((x) => x.text)
}
