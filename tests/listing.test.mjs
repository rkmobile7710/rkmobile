import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseFilters, parseSort, parsePage, toParams, fixPrice, searchScore, applyFilters, sortProducts, buildFacets,
  activeChips, removeChip, clearFilterFields, countActiveFilters, suggest, broaderSearches, highlight, normalize, EMPTY_FILTERS,
} from '../src/lib/shopFilters.js'
import { pushRecent, removeRecent, clearRecent, loadList, recentSearches, recentlyViewed } from '../src/lib/recent.js'

let n = 0
const P = (o) => ({ id: 'p' + ++n, name: 'Item', sku: '', brand: '', price: 100, mrp: 100, stock: 10, categorySlug: 'chargers', categoryName: 'Chargers',
  discountPct: 0, rating: 0, reviews: 0, sold: 0, createdAt: '2026-01-01T00:00:00Z', ...o })
const cat = [
  P({ id: 'a', name: 'Fast Charger 20W', brand: 'Mi', price: 599, mrp: 799, discountPct: 25, rating: 4.5, reviews: 10, sold: 30, createdAt: '2026-03-01' }),
  P({ id: 'b', name: 'Type-C Cable 1m', brand: 'Boat', categorySlug: 'cables', categoryName: 'Cables', price: 199, mrp: 199, stock: 0, createdAt: '2026-02-01' }),
  P({ id: 'c', name: 'Power Bank 10000mAh', brand: 'Mi', categorySlug: 'power-banks', categoryName: 'Power Banks', price: 1299, mrp: 1999, discountPct: 35, rating: 3.6, reviews: 4, sold: 5, createdAt: '2026-04-01' }),
  P({ id: 'd', name: 'Wireless Earbuds', brand: 'Boat', categorySlug: 'earphones', categoryName: 'Earphones', price: 1999, mrp: 3999, discountPct: 50, rating: 4.2, reviews: 22, sold: 80, createdAt: '2026-01-15' }),
  P({ id: 'e', name: 'Phone Case Clear', brand: '', categorySlug: 'cases', categoryName: 'Cases', price: 99, mrp: 99, createdAt: '2026-05-01', sku: 'CASE-77' }),
]
const ids = (l) => l.map((p) => p.id).join('')
const F = (o) => ({ ...EMPTY_FILTERS, brands: [], ...o })

test('URL round-trip keeps every filter and drops defaults', () => {
  const f = F({ q: 'fast charger', category: 'chargers', brands: ['Mi', 'Boat'], min: 100, max: 900, rating: 4, inStock: true, discount: 25 })
  const sp = toParams(f, { sort: 'price-asc', page: 3 })
  assert.deepEqual(parseFilters(new URLSearchParams(sp.toString())), f)
  assert.equal(parseSort(sp), 'price-asc'); assert.equal(parsePage(sp), 3)
  assert.equal(toParams(F({})).toString(), '')
})
test('parse is defensive: junk values become defaults', () => {
  const sp = new URLSearchParams('min=-5&max=abc&rating=9&discount=0&sort=hack&page=-2&stock=no&q=%20%20x%20%20y')
  const f = parseFilters(sp)
  assert.equal(f.min, 0); assert.equal(f.max, 0); assert.equal(f.rating, 0); assert.equal(f.discount, 0); assert.equal(f.inStock, false); assert.equal(f.q, 'x y')
  assert.equal(parseSort(sp), 'relevance'); assert.equal(parsePage(sp), 1)
})
test('legacy links (?category ?max ?rating ?sort) still parse', () => {
  const sp = new URLSearchParams('category=chargers&max=500&rating=4&sort=discount')
  assert.deepEqual([parseFilters(sp).category, parseFilters(sp).max, parseFilters(sp).rating, parseSort(sp)], ['chargers', 500, 4, 'discount'])
})
test('fixPrice swaps a reversed range', () => { assert.deepEqual([fixPrice(F({ min: 900, max: 100 })).min, fixPrice(F({ min: 900, max: 100 })).max], [100, 900]) })

test('search: every word must match; name beats brand beats category', () => {
  assert.equal(ids(applyFilters(cat, F({ q: 'fast charger' }))), 'a')
  assert.equal(ids(applyFilters(cat, F({ q: 'charger fast' }))), 'a')          // word order does not matter
  assert.equal(ids(applyFilters(cat, F({ q: 'zzz' }))), '')
  assert.equal(ids(applyFilters(cat, F({ q: 'type c' }))), 'b'); assert.equal(ids(applyFilters(cat, F({ q: 'type-c' }))), 'b')
  assert.equal(ids(applyFilters(cat, F({ q: 'powerbank' }))), 'c')               // no space
  assert.equal(ids(applyFilters(cat, F({ q: 'case-77' }))), 'e')                 // SKU
  assert.equal(ids(applyFilters(cat, F({ q: 'MI' }))), 'ac')                     // brand, case-insensitive
  assert.ok(searchScore(cat[0], 'fast') > searchScore(cat[0], 'mi'))
  assert.equal(searchScore(cat[0], ''), 1)
})
test('search: an exact SKU ranks above partial matches of its parts', () => {
  const l = [P({ id: 'x17', name: 'Cable 17', sku: 'SKU-17' }), P({ id: 'x7', name: 'Cable 7', sku: 'SKU-7' }), P({ id: 'x27', name: 'Cable 27', sku: 'SKU-27' })]
  const out = sortProducts(applyFilters(l, F({ q: 'sku-7' })), 'relevance', 'sku-7')
  assert.equal(out.length, 3); assert.equal(out[0].id, 'x7')
})
test('search ignores regex / SQL-ish characters safely', () => {
  for (const q of ['(', '[a-z', '.*', '%', "'; drop", '\\']) assert.doesNotThrow(() => applyFilters(cat, F({ q })))
})

test('filters combine (AND) and each one works alone', () => {
  assert.equal(ids(applyFilters(cat, F({ category: 'chargers' }))), 'a')
  assert.equal(ids(applyFilters(cat, F({ brands: ['Mi'] }))), 'ac')
  assert.equal(ids(applyFilters(cat, F({ brands: ['Mi', 'Boat'] }))), 'abcd')      // brands are OR within the group
  assert.equal(ids(applyFilters(cat, F({ min: 500, max: 1999 }))), 'acd')           // inclusive bounds
  assert.equal(ids(applyFilters(cat, F({ min: 1300 }))), 'd'); assert.equal(ids(applyFilters(cat, F({ max: 199 }))), 'be')
  assert.equal(ids(applyFilters(cat, F({ rating: 4 }))), 'ad'); assert.equal(ids(applyFilters(cat, F({ rating: 3 }))), 'acd')
  assert.equal(ids(applyFilters(cat, F({ inStock: true }))), 'acde')
  assert.equal(ids(applyFilters(cat, F({ discount: 30 }))), 'cd')
  assert.equal(ids(applyFilters(cat, F({ brands: ['Mi'], min: 1000, inStock: true, discount: 10, rating: 3 }))), 'c')
  assert.equal(ids(applyFilters(cat, F({ q: 'mi', category: 'power-banks', max: 500 }))), '')
})
test('removing one filter leaves the others untouched', () => {
  const f = F({ q: 'mi', brands: ['Mi'], min: 100, max: 2000, rating: 3, inStock: true, discount: 10, category: 'chargers' })
  const g = removeChip(f, 'price'); assert.deepEqual([g.min, g.max, g.q, g.rating, g.inStock, g.discount, g.category, g.brands], [0, 0, 'mi', 3, true, 10, 'chargers', ['Mi']])
  assert.deepEqual(removeChip(F({ brands: ['Mi', 'Boat'] }), 'brand:Mi').brands, ['Boat'])
  assert.equal(removeChip(f, 'q').q, ''); assert.equal(removeChip(f, 'nope'), f)
})
test('chips list exactly what is active; clearFilterFields keeps the search', () => {
  const f = F({ q: 'x', category: 'cases', brands: ['Mi'], min: 5, rating: 4, inStock: true, discount: 25 })
  assert.deepEqual(activeChips(f, { categoryName: 'Cases' }).map((c) => c.id), ['q', 'category', 'brand:Mi', 'price', 'rating', 'stock', 'discount'])
  assert.equal(activeChips(F({ max: 500 }))[0].label, 'Under ₹500'); assert.equal(activeChips(F({ min: 5000 }))[0].label, '₹5,000 & above')
  assert.equal(activeChips(F({ min: 500, max: 1000 }))[0].label, '₹500 – ₹1,000')
  const c = clearFilterFields(f); assert.equal(c.q, 'x'); assert.equal(countActiveFilters(c), 0); assert.equal(countActiveFilters(f), 6)
})

test('sorting', () => {
  assert.equal(ids(sortProducts(cat, 'price-asc')), 'ebacd'); assert.equal(ids(sortProducts(cat, 'price-desc')), 'dcabe')
  assert.equal(ids(sortProducts(cat, 'newest')), 'ecabd')
  assert.equal(ids(sortProducts(cat, 'popular')), 'daceb')                             // sold 80, 30, 5, then ties by newest
  assert.equal(ids(sortProducts(cat, 'discount')).slice(0, 3), 'dca')                  // 50%, 35%, 25%
  assert.equal(ids(sortProducts(cat, 'rating')).slice(0, 3), 'adc')                    // 4.5, 4.2, 3.6; unrated last
  assert.equal(ids(sortProducts(cat, 'relevance')), 'ecabd')                           // no search -> newest first
  assert.equal(ids(sortProducts(applyFilters(cat, F({ q: 'mi' })), 'relevance', 'mi')), 'ac')   // equal score -> more sold first
  const input = [...cat]; sortProducts(input, 'price-asc'); assert.equal(ids(input), 'abcde', 'input array is not mutated')
})
test('relevance: name-prefix match ranks above a later match', () => {
  const l = [P({ id: 'x', name: 'Super Fast Charger' }), P({ id: 'y', name: 'Fast Charger' }), P({ id: 'z', name: 'Cable', brand: 'Fast' })]
  assert.equal(ids(sortProducts(applyFilters(l, F({ q: 'fast' })), 'relevance', 'fast')), 'yxz')
})

test('facet counts ignore their own filter but respect the others', () => {
  const x = buildFacets(cat, F({ category: 'chargers', brands: ['Mi'], inStock: true }))
  assert.deepEqual(x.categories, { chargers: 1, 'power-banks': 1 })                  // brand + stock applied, category not
  assert.deepEqual(x.brands, { Mi: 1 })                                              // category + stock applied, brand not
  assert.equal(x.inStock, 1)                                                         // category + brand applied, stock not
  const all = buildFacets(cat, F({}))
  assert.deepEqual(all.ratings, { 4: 2, 3: 3 }); assert.deepEqual(all.discounts, { 10: 3, 25: 3, 40: 1, 50: 1 })
  assert.deepEqual(all.allBrands, ['Boat', 'Mi']); assert.equal(all.hasRatings, true); assert.equal(all.hasDiscounts, true)
  assert.deepEqual([all.minPrice, all.maxPrice], [99, 1999]); assert.equal(all.inStock, 4)
  const none = buildFacets([], F({})); assert.deepEqual([none.minPrice, none.maxPrice, none.hasRatings], [0, 0, false])
})

test('suggestions: best matches first, plus matching categories and brands', () => {
  const s = suggest(cat, [{ id: 1, name: 'Chargers', slug: 'chargers' }, { id: 2, name: 'Cables', slug: 'cables' }], 'charger')
  assert.equal(ids(s.products), 'a'); assert.deepEqual(s.categories.map((c) => c.slug), ['chargers'])
  assert.deepEqual(suggest(cat, [], 'bo').brands, ['Boat']); assert.equal(suggest(cat, [], '').products.length, 0)
  assert.equal(suggest(cat, [], 'e', { limit: 2 }).products.length, 2)
})
test('no-results helper offers single words that do match', () => {
  assert.deepEqual(broaderSearches(cat, 'charger zzz').map((x) => x.term), ['charger'])
  assert.deepEqual(broaderSearches(cat, 'zzz'), [])
})
test('highlight splits text without losing characters', () => {
  const h = highlight('Fast Charger 20W', 'fast 20'); assert.equal(h.map((x) => x.text).join(''), 'Fast Charger 20W')
  assert.deepEqual(h.filter((x) => x.hit).map((x) => x.text), ['Fast', '20'])
  assert.deepEqual(highlight('abc', ''), [{ text: 'abc', hit: false }]); assert.doesNotThrow(() => highlight('a(b', '(('))
  assert.equal(normalize('Type-C  Cable!'), 'type c cable')
})

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } }
test('recent lists: newest first, no duplicates (any case), capped, removable', () => {
  const st = mem()
  for (const w of ['a', 'b', 'c', 'A']) pushRecent('k', w, 3, st)
  assert.deepEqual(loadList('k', 3, st), ['A', 'c', 'b'])
  assert.deepEqual(removeRecent('k', 'c', 3, st), ['A', 'b']); assert.deepEqual(clearRecent('k', st), []); assert.deepEqual(loadList('k', 3, st), [])
  assert.deepEqual(pushRecent('k', '   ', 3, st), [])                                   // blank ignored
  recentSearches.push('charger', st); assert.deepEqual(recentSearches.load(st), ['charger'])
  for (let i = 0; i < 20; i++) recentlyViewed.push('id' + i, st); assert.equal(recentlyViewed.load(st).length, 12); assert.equal(recentlyViewed.load(st)[0], 'id19')
})
test('recent lists survive broken or blocked storage', () => {
  const bad = { getItem: () => '{not json', setItem: () => { throw new Error('quota') }, removeItem: () => { throw new Error('x') } }
  assert.deepEqual(loadList('k', 5, bad), []); assert.doesNotThrow(() => pushRecent('k', 'x', 5, bad)); assert.doesNotThrow(() => clearRecent('k', bad))
  const thrower = { getItem: () => { throw new Error('blocked') } }; assert.deepEqual(loadList('k', 5, thrower), [])
  assert.deepEqual(loadList('k', 5, { getItem: () => '{"a":1}' }), []); assert.deepEqual(loadList('k', 5, { getItem: () => '[1,"ok",null]' }), ['ok'])
})
