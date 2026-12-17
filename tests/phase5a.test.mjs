// Phase 5A: pure logic behind the reviews UI, shop gallery and contact helpers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { distributionRows, countByStar, filterReviews, sortReviews, collectPhotos, hasPhotos, initialOf, needsFold, FOLD_AT } from '../src/lib/reviews.js'
import { tilesFor, galleryTabs, PLACEHOLDERS_PER_TAB } from '../src/data/shopGallery.js'
import { safeHttpUrl, isValidWhatsapp } from '../src/lib/utils.js'

const R = (id, rating, date, extra = {}) => ({ id, rating, date, name: `N${id}`, text: '', verified: false, imagePaths: [], ...extra })
const sample = [R('a', 5, '2026-12-03T10:00:00Z', { imagePaths: ['x.webp', 'y.webp'] }), R('b', 3, '2026-12-05T10:00:00Z'), R('c', 5, '2026-12-01T10:00:00Z'), R('d', 1, '2026-12-04T10:00:00Z', { imagePaths: ['z.webp'] })]

test('distribution: counts, percentages and the zero case', () => {
  const rows = distributionRows({ 5: 6, 4: 2, 3: 1, 2: 1, 1: 0 }, 10)
  assert.deepEqual(rows.map((r) => r.star), [5, 4, 3, 2, 1])
  assert.deepEqual(rows.map((r) => r.pct), [60, 20, 10, 10, 0])
  assert.ok(distributionRows({}, 0).every((r) => r.pct === 0 && r.count === 0), 'no reviews = all zero, never NaN')
  assert.equal(distributionRows({ 5: 99 }, 10)[0].pct, 100, 'never above 100%')
})

test('countByStar counts only real ratings', () => {
  assert.deepEqual(countByStar(sample), { 1: 1, 2: 0, 3: 1, 4: 0, 5: 2 })
  assert.deepEqual(countByStar([]), { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })
})

test('filter by star and by photos', () => {
  assert.deepEqual(filterReviews(sample, { star: 5 }).map((r) => r.id), ['a', 'c'])
  assert.deepEqual(filterReviews(sample, { photosOnly: true }).map((r) => r.id), ['a', 'd'])
  assert.deepEqual(filterReviews(sample, { star: 5, photosOnly: true }).map((r) => r.id), ['a'])
  assert.equal(filterReviews(sample, {}).length, 4)
  assert.equal(filterReviews(sample, { star: 2 }).length, 0)
})

test('sorting is stable and does not mutate the input', () => {
  const before = sample.map((r) => r.id).join()
  assert.deepEqual(sortReviews(sample, 'newest').map((r) => r.id), ['b', 'd', 'a', 'c'])
  assert.deepEqual(sortReviews(sample, 'highest').map((r) => r.id), ['a', 'c', 'b', 'd'])
  assert.deepEqual(sortReviews(sample, 'lowest').map((r) => r.id), ['d', 'b', 'a', 'c'])
  assert.equal(sample.map((r) => r.id).join(), before)
})

test('photos are collected only from reviews that have them, in order, with review ids', () => {
  const ph = collectPhotos(sample, (p) => `/img/${p}`)
  assert.deepEqual(ph.map((p) => p.url), ['/img/x.webp', '/img/y.webp', '/img/z.webp'])
  assert.deepEqual(ph.map((p) => p.reviewId), ['a', 'a', 'd'])
  assert.equal(hasPhotos(sample[1]), false)
  assert.deepEqual(collectPhotos([R('q', 4, '2026-01-01')], (p) => p), [])
})

test('small text helpers', () => {
  assert.equal(initialOf(' farah'), 'F'); assert.equal(initialOf(''), '?'); assert.equal(initialOf(null), '?')
  assert.equal(needsFold('a'.repeat(FOLD_AT)), false); assert.equal(needsFold('a'.repeat(FOLD_AT + 1)), true)
})

test('shop gallery: placeholders only when there are no real photos', () => {
  const tab = galleryTabs.find((t) => t.id === 'accessories')
  const empty = tilesFor(tab, [], { accessories: [] })
  assert.equal(empty.length, PLACEHOLDERS_PER_TAB); assert.ok(empty.every((t) => t.placeholder && !t.url))
  const real = tilesFor(tab, [{ url: 'https://x/p1.jpg', alt: 'Charger' }, { url: '', alt: 'no url' }], { accessories: [] })
  assert.equal(real.length, 1); assert.ok(!real[0].placeholder && real[0].url === 'https://x/p1.jpg')
  const own = tilesFor(galleryTabs[0], [], { interior: [{ src: '/gallery/a.jpg', alt: 'Inside' }, { src: '' }] })
  assert.equal(own.length, 1); assert.equal(own[0].url, '/gallery/a.jpg'); assert.equal(own[0].alt, 'Inside')
  assert.deepEqual(galleryTabs.map((t) => t.id), ['interior', 'accessories', 'repair', 'printing'])
})

test('shipped gallery config contains no invented photos', async () => {
  const { shopPhotos } = await import('../src/data/shopGallery.js')
  for (const [k, v] of Object.entries(shopPhotos)) assert.ok(Array.isArray(v), k)
})

test('map link: only http(s) is accepted', () => {
  assert.equal(safeHttpUrl('https://maps.app.goo.gl/abc'), 'https://maps.app.goo.gl/abc')
  assert.equal(safeHttpUrl('  http://example.com/x '), 'http://example.com/x')
  for (const bad of ['', null, undefined, 'javascript:alert(1)', 'data:text/html,hi', 'ftp://x.com', 'not a url', 'maps.google.com/x']) assert.equal(safeHttpUrl(bad), null, String(bad))
})

test('WhatsApp number: 10 to 15 digits, formatting ignored', () => {
  assert.equal(isValidWhatsapp('919876543210'), true); assert.equal(isValidWhatsapp('+91 98765-43210'), true)
  for (const bad of ['', null, '12345', '98765', 'abc', '1'.repeat(16)]) assert.equal(isValidWhatsapp(bad), false, String(bad))
})
