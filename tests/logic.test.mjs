import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveCart, cartTotals, toOrderItems, round2 } from '../src/lib/cart.js'
import { validateCheckout } from '../src/lib/validation.js'
import { orderMessage, bookingMessage, productEnquiryMessage, orderEnquiryMessage, customerWaUrl } from '../src/lib/whatsapp.js'
import { buildWhatsappUrl, productBadges, savingsAmount, discountPct } from '../src/lib/utils.js'
import { availableMethods, getMethod, nextStepAfterOrder, PAYMENT_METHODS } from '../src/services/payments.js'

const P = (id, price, mrp, stock) => ({ id, name: `Product ${id}`, price, mrp, stock })
const catalogue = [P('a', 90, 120, 5), P('b', 50, 50, 1), P('c', 199.99, 299.99, 0)]

test('resolveCart: drops unknown products, clamps to stock, keeps out-of-stock lines flagged', () => {
  const lines = resolveCart([{ id: 'a', qty: 9 }, { id: 'zzz', qty: 1 }, { id: 'c', qty: 2 }], catalogue)
  assert.equal(lines.length, 2)
  const a = lines.find((l) => l.id === 'a'), c = lines.find((l) => l.id === 'c')
  assert.equal(a.qty, 5); assert.equal(a.clamped, true); assert.equal(a.inStock, true)
  assert.equal(c.inStock, false); assert.equal(c.qty, 2)
})

test('cartTotals: subtotal = MRP x qty, discount = difference, total = selling price x qty', () => {
  const t = cartTotals(resolveCart([{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }], catalogue))
  assert.equal(t.subtotal, 290); assert.equal(t.total, 230); assert.equal(t.discount, 60); assert.equal(t.count, 3)
  assert.equal(t.hasProblems, false)
})

test('cartTotals: out-of-stock lines are excluded from money and block checkout', () => {
  const t = cartTotals(resolveCart([{ id: 'a', qty: 1 }, { id: 'c', qty: 1 }], catalogue))
  assert.equal(t.total, 90); assert.equal(t.hasProblems, true); assert.equal(t.problemCount, 1)
})

test('cartTotals: no floating point drift on paise values', () => {
  const t = cartTotals(resolveCart([{ id: 'c', qty: 1 }], [P('c', 199.99, 299.99, 3)]))
  assert.equal(t.total, 199.99); assert.equal(t.subtotal, 299.99); assert.equal(t.discount, 100)
  assert.equal(round2(0.1 + 0.2), 0.3)
  const many = cartTotals(resolveCart([{ id: 'x', qty: 3 }], [P('x', 33.33, 40.1, 10)]))
  assert.equal(many.total, 99.99); assert.equal(many.subtotal, 120.3)
})

test('cartTotals: empty cart', () => {
  const t = cartTotals([]); assert.deepEqual([t.subtotal, t.total, t.discount, t.count, t.hasProblems], [0, 0, 0, 0, false])
})

test('toOrderItems sends only ids + quantities of in-stock lines (never prices)', () => {
  const items = toOrderItems(resolveCart([{ id: 'a', qty: 2 }, { id: 'c', qty: 1 }], catalogue))
  assert.deepEqual(items, [{ product_id: 'a', quantity: 2 }])
})

test('validateCheckout: delivery requires address, city, state, 6-digit PIN, 10-digit mobile', () => {
  const empty = validateCheckout({ name: '', phone: '', address: '', city: '', state: '', pincode: '', notes: '' }, true)
  assert.deepEqual(Object.keys(empty).sort(), ['address', 'city', 'name', 'phone', 'pincode', 'state'])
  const ok = { name: 'Ravi Kumar', phone: '9811111111', address: '12 Main Road', city: 'Ghazipur', state: 'Uttar Pradesh', pincode: '233001', notes: '' }
  assert.deepEqual(validateCheckout(ok, true), {})
  assert.ok(validateCheckout({ ...ok, phone: '5811111111' }, true).phone, 'must start with 6-9')
  assert.ok(validateCheckout({ ...ok, phone: '98111' }, true).phone)
  assert.ok(validateCheckout({ ...ok, pincode: '23300' }, true).pincode)
  assert.ok(validateCheckout({ ...ok, pincode: '23300a' }, true).pincode)
})

test('validateCheckout: shop pickup needs only name + phone', () => {
  assert.deepEqual(validateCheckout({ name: 'Ravi', phone: '9811111111', address: '', city: '', state: '', pincode: '', notes: '' }, false), {})
})

test('payments: COD follows the admin switch; online is reserved and never offered', () => {
  const on = availableMethods({ codEnabled: true, whatsapp: '919999999999' }).map((m) => m.id)
  assert.deepEqual(on, ['cod', 'shop_pickup', 'whatsapp'])
  assert.equal(getMethod('cod').enabled({ codEnabled: false }), false)
  assert.equal(getMethod('whatsapp').enabled({ whatsapp: '' }), false)
  assert.equal(getMethod('online').enabled({ codEnabled: true, whatsapp: '91' }), false)
  assert.equal(PAYMENT_METHODS.find((m) => m.id === 'shop_pickup').needsAddress, false)
})

const order = { number: 'RK-261213-AB23', name: 'Ravi Kumar', phone: '9811111111', paymentMethod: 'cod', address: '12 Main Road', city: 'Ghazipur', state: 'Uttar Pradesh', pincode: '233001',
  notes: 'Call first', items: [{ name: 'Charger 20W', qty: 2, price: 90 }], subtotal: 240, discount: 60, total: 180 }

test('WhatsApp order message contains id, items, discount, total, address, note', () => {
  const m = orderMessage('RK MOBILE', order)
  for (const part of ['RK-261213-AB23', 'Charger 20W x 2 = ₹180', 'Discount: -₹60', 'Total: ₹180', 'Cash on Delivery', 'Ghazipur, Uttar Pradesh, 233001', 'Note: Call first']) assert.ok(m.includes(part), part)
})

test('WhatsApp pickup order says pickup and has no address line', () => {
  const m = orderMessage('RK MOBILE', { ...order, paymentMethod: 'shop_pickup', address: undefined, city: undefined, state: undefined, pincode: undefined })
  assert.ok(m.includes('pick up from the shop')); assert.ok(!m.includes('Address:'))
})

test('WhatsApp url: uses the configured number, encodes text, null when no number', () => {
  const url = buildWhatsappUrl('919876543210', 'Hello & welcome\nLine 2')
  assert.ok(url.startsWith('https://wa.me/919876543210?text=')); assert.ok(url.includes('%26')); assert.ok(url.includes('%0A'))
  assert.equal(buildWhatsappUrl('', 'x'), null)
  assert.equal(customerWaUrl('9811111111', 'hi'), 'https://wa.me/919811111111?text=hi')
  assert.equal(customerWaUrl('123', 'hi'), null)
})

test('WhatsApp product, booking and order-enquiry messages', () => {
  assert.ok(productEnquiryMessage('RK MOBILE', { name: 'Cable', sku: 'C-1', price: 50 }).includes('Cable (SKU: C-1)'))
  const b = bookingMessage('RK MOBILE', { ref: 'AB12CD34', service: 'Mobile Hardware Repairing', name: 'Ravi', phone: '9811111111', device: 'Redmi Note 10', details: 'Screen broken' })
  for (const part of ['AB12CD34', 'Mobile Hardware Repairing', 'Redmi Note 10', 'Screen broken']) assert.ok(b.includes(part))
  assert.ok(orderEnquiryMessage('RK MOBILE', { number: 'RK-1', status: 'Pending', total: 180 }).includes('RK-1'))
})

test('nextStepAfterOrder: WhatsApp orders get a confirm link, others only an optional one', () => {
  const waLink = (t) => buildWhatsappUrl('919876543210', t)
  const w = nextStepAfterOrder('whatsapp', order, { shopName: 'RK MOBILE', waLink })
  assert.equal(w.kind, 'whatsapp'); assert.ok(decodeURIComponent(w.url).includes('CONFIRM'))
  const c = nextStepAfterOrder('cod', order, { shopName: 'RK MOBILE', waLink })
  assert.equal(c.kind, 'none'); assert.ok(c.whatsappUrl)
  assert.equal(nextStepAfterOrder('whatsapp', order, { shopName: 'RK', waLink: () => null }).kind, 'none')
})

// ---- Phase 2: badges and savings are derived from real product fields only ----
const DAY = 86_400_000, NOW_T = Date.parse('2026-12-05T12:00:00Z')
const B = (o) => productBadges({ stock: 20, sold: 0, createdAt: new Date(NOW_T - 90 * DAY).toISOString(), ...o }, NOW_T).map((b) => b.key)

test('productBadges: Bestseller needs sold_count >= 10', () => {
  assert.deepEqual(B({ sold: 10 }), ['bestseller']); assert.deepEqual(B({ sold: 9 }), [])
})
test('productBadges: New Arrival only within 30 days (and never for future dates)', () => {
  assert.deepEqual(B({ createdAt: new Date(NOW_T - 29 * DAY).toISOString() }), ['new'])
  assert.deepEqual(B({ createdAt: new Date(NOW_T - 31 * DAY).toISOString() }), [])
  assert.deepEqual(B({ createdAt: new Date(NOW_T + 3 * DAY).toISOString() }), [])
  assert.deepEqual(B({ createdAt: undefined }), [])
})
test('productBadges: Limited Stock at 5 or fewer, none when out of stock, priority limited > bestseller > new', () => {
  assert.deepEqual(B({ stock: 5 }), ['limited']); assert.deepEqual(B({ stock: 6 }), [])
  assert.deepEqual(B({ stock: 0, sold: 50 }), [])
  assert.deepEqual(B({ stock: 2, sold: 50, createdAt: new Date(NOW_T - DAY).toISOString() }), ['limited', 'bestseller', 'new'])
  assert.deepEqual(productBadges(null), [])
})
test('savingsAmount / discountPct: zero without a real discount, no float noise', () => {
  assert.equal(savingsAmount(309, 459), 150); assert.equal(savingsAmount(100, 100), 0); assert.equal(savingsAmount(120, 100), 0)
  assert.equal(savingsAmount(199.99, 299.99), 100); assert.equal(discountPct(309, 459), 33); assert.equal(discountPct(100, 100), 0)
})
