import test from 'node:test'
import assert from 'node:assert/strict'
import { parseOpeningHours, localBusinessLd, productLd, clip } from '../src/lib/seo.js'
import { escapeHtml, injectProductMeta, buildSitemap, buildRobots, safeOrigin, UUID_RE } from '../api/_lib/seo.js'

test('opening hours parser', () => {
  assert.deepEqual(parseOpeningHours('9:00 AM – 8:00 PM (Daily)'), ['Mo-Su 09:00-20:00'])
  assert.deepEqual(parseOpeningHours('10 AM - 7 PM (Mon-Sat)'), ['Mo-Sa 10:00-19:00'])
  assert.deepEqual(parseOpeningHours('12:00 PM – 9:30 PM daily'), ['Mo-Su 12:00-21:30'])
  assert.deepEqual(parseOpeningHours('Open when we feel like it'), [])
  assert.deepEqual(parseOpeningHours('9 AM - 5 PM (Sat-Mon)'), [])
})
test('clip keeps whole words', () => {
  assert.equal(clip('short'), 'short')
  const c = clip('word '.repeat(100), 50); assert.ok(c.length <= 50 && c.endsWith('…'))
})
test('LocalBusiness JSON-LD uses real settings only', () => {
  const ld = localBusinessLd({ shopName: 'RK MOBILE', address: 'Ghazipur', hours: '9:00 AM – 8:00 PM (Daily)', phone: '', facebook: 'javascript:x', instagram: 'https://instagram.com/x', mapsUrl: '' }, 'https://x.in')
  assert.equal(ld['@type'], 'MobilePhoneStore'); assert.equal(ld.telephone, undefined)
  assert.deepEqual(ld.sameAs, ['https://instagram.com/x']); assert.deepEqual(ld.openingHours, ['Mo-Su 09:00-20:00'])
})
test('Product JSON-LD: rating only when real reviews exist', () => {
  const p = { id: 'a', name: 'Cable', sku: 'C1', description: 'd', images: [{ url: 'https://i/1.webp' }], brand: '', price: 199, stock: 3, reviews: 0, rating: 0 }
  assert.equal(productLd(p, 'https://x.in', 'S').aggregateRating, undefined)
  assert.equal(productLd(p, 'https://x.in', 'S').offers.availability, 'https://schema.org/InStock')
  assert.equal(productLd({ ...p, stock: 0 }, 'https://x.in', 'S').offers.availability, 'https://schema.org/OutOfStock')
  assert.equal(productLd({ ...p, reviews: 4, rating: 4.5 }, 'https://x.in', 'S').aggregateRating.reviewCount, 4)
})
test('meta injection escapes hostile product names', () => {
  const html = '<html><head><title>x</title><meta name="description" content="old" /><meta property="og:title" content="old" /></head><body></body></html>'
  const out = injectProductMeta(html, { id: 'i', name: '"><script>alert(1)</script>', description: 'a & b', image: null }, 'https://x.in')
  assert.ok(!out.includes('<script>alert')); assert.ok(out.includes('&lt;script&gt;')); assert.ok(!out.includes('content="old"'))
  assert.equal((out.match(/property="og:title"/g) || []).length, 1)
  assert.equal(escapeHtml(`<'"&>`), '&lt;&#39;&quot;&amp;&gt;')
})
test('sitemap lists only valid public urls; robots blocks private areas', () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const xml = buildSitemap({ origin: 'https://x.in', categories: [{ slug: 'chargers' }, { slug: 'bad slug<' }], products: [{ id, updated_at: '2026-01-02T00:00:00Z' }, { id: 'nope' }] })
  assert.ok(xml.includes(`/products/${id}`)); assert.ok(!xml.includes('nope')); assert.ok(!xml.includes('bad slug')); assert.ok(xml.includes('<lastmod>2026-01-02</lastmod>'))
  const r = buildRobots('https://x.in'); assert.ok(r.includes('Disallow: /admin')); assert.ok(r.includes('Sitemap: https://x.in/sitemap.xml'))
  assert.equal(safeOrigin('evil.com/x'), ''); assert.equal(safeOrigin('shop.vercel.app'), 'https://shop.vercel.app'); assert.ok(UUID_RE.test(id))
})
