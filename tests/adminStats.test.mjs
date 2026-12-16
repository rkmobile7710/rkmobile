import test from 'node:test'
import assert from 'node:assert/strict'
import { revenueSummary, dailySeries, statusBreakdown, attentionItems, niceMax, shortRupees, averageRating, lowStockList, topSelling } from '../src/admin/lib/stats.js'

const now = new Date(2026, 11, 16, 12)
const o = (total, statusValue = 'pending', paymentStatus = 'unpaid', daysAgo = 0) => ({ total, statusValue, paymentStatus, date: new Date(2026, 11, 16 - daysAgo, 10).toISOString() })

test('revenue leaves out cancelled and refunded orders', () => {
  const r = revenueSummary([o(100), o(200.5, 'delivered', 'paid'), o(999, 'cancelled', 'paid'), o(50, 'delivered', 'refunded')])
  assert.deepEqual(r, { total: 300.5, paid: 200.5, count: 2 })
  assert.deepEqual(revenueSummary([]), { total: 0, paid: 0, count: 0 })
})

test('daily series fills empty days and ignores orders outside the window', () => {
  const d = dailySeries([o(100), o(40, 'cancelled'), o(70, 'pending', 'unpaid', 6), o(5, 'pending', 'unpaid', 7)], 7, now)
  assert.equal(d.length, 7)
  assert.deepEqual([d[6].sales, d[6].count, d[0].sales, d[3].sales], [100, 2, 70, 0])
})

test('status breakdown, stock, top sellers, rating', () => {
  assert.equal(statusBreakdown([o(1), o(1), o(1, 'shipped')]).find((r) => r.value === 'pending').count, 2)
  const p = [{ stock: 9, sold: 1 }, { stock: 0, sold: 0 }, { stock: 5, sold: 4 }, { stock: 6, sold: 2 }]
  assert.deepEqual(lowStockList(p).map((x) => x.stock), [0, 5])
  assert.deepEqual(topSelling(p).map((x) => x.sold), [4, 2, 1])
  assert.equal(averageRating([{ rating: 5, status: 'approved' }, { rating: 1, status: 'hidden' }]), 5)
  assert.equal(averageRating([]), null)
})

test('notifications only list things that need attention', () => {
  assert.deepEqual(attentionItems({ orders: [], bookings: [], products: [] }), [])
  const a = attentionItems({ orders: [o(1)], bookings: [{ status: 'contacted' }], products: [{ stock: 0 }, { stock: 2 }] })
  assert.deepEqual(a.map((x) => [x.key, x.count]), [['orders', 1], ['out', 1], ['low', 1]])
})

test('axis helpers', () => {
  assert.deepEqual([niceMax(0), niceMax(900), niceMax(3100), niceMax(4000)], [1, 1000, 4000, 4000])
  assert.deepEqual([shortRupees(500), shortRupees(1500), shortRupees(250000)], ['₹500', '₹1.5k', '₹2.5L'])
})
