// Pure dashboard calculations. Everything is derived from rows the admin screen already loaded from the database.
import { LOW_STOCK, ORDER_STATUS_LIST } from '../../lib/constants.js'

export const LOAD_LIMIT = 500   // services/admin.js loads at most this many orders / reviews

// An order counts towards sales unless it was cancelled or its money was refunded.
export const isSale = (o) => o.statusValue !== 'cancelled' && o.paymentStatus !== 'refunded'
const sum = (list) => Math.round(list.reduce((s, o) => s + o.total, 0) * 100) / 100

export function revenueSummary(orders) {
  const sales = orders.filter(isSale)
  return { total: sum(sales), paid: sum(sales.filter((o) => o.paymentStatus === 'paid')), count: sales.length }
}

const dayKey = (d) => new Date(d).toLocaleDateString('en-CA')   // YYYY-MM-DD in the viewer's timezone

// One entry per day, oldest first. `sales` = order value of that day's sales; `count` = all orders placed that day.
export function dailySeries(orders, days, now = new Date()) {
  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(now); date.setDate(date.getDate() - (days - 1 - i))
    return { key: dayKey(date), date, sales: 0, count: 0 }
  })
  const byKey = new Map(series.map((d) => [d.key, d]))
  for (const o of orders) {
    const d = byKey.get(dayKey(o.date)); if (!d) continue
    d.count += 1
    if (isSale(o)) d.sales = Math.round((d.sales + o.total) * 100) / 100
  }
  return series
}

export const statusBreakdown = (orders) =>
  ORDER_STATUS_LIST.map(([value, label]) => ({ value, label, count: orders.filter((o) => o.statusValue === value).length }))

export const lowStockList = (products) => products.filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock)
export const topSelling = (products, n = 5) => products.filter((p) => p.sold > 0).sort((a, b) => b.sold - a.sold).slice(0, n)

export function averageRating(reviews) {
  const shown = reviews.filter((r) => r.status === 'approved')
  return shown.length ? shown.reduce((s, r) => s + r.rating, 0) / shown.length : null
}

// Things that need the shop owner's attention right now (drives the bell icon). No "read" state: an item goes away once handled.
export function attentionItems({ orders, bookings, products }) {
  const pending = orders.filter((o) => o.statusValue === 'pending').length
  const fresh = bookings.filter((b) => b.status === 'new').length
  const out = products.filter((p) => p.stock === 0).length
  const low = products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length
  const s = (n) => (n === 1 ? '' : 's')
  return [
    pending && { key: 'orders', count: pending, to: '/admin/orders', title: `${pending} pending order${s(pending)}`, text: 'Waiting for confirmation' },
    fresh && { key: 'bookings', count: fresh, to: '/admin/bookings', title: `${fresh} new booking${s(fresh)}`, text: 'Service requests to follow up' },
    out && { key: 'out', count: out, to: '/admin/inventory', title: `${out} product${s(out)} out of stock`, text: 'Customers cannot buy these' },
    low && { key: 'low', count: low, to: '/admin/inventory', title: `${low} product${s(low)} running low`, text: `${LOW_STOCK} units or fewer left` },
  ].filter(Boolean)
}

// "₹1.2k" style labels for chart axes (Indian units).
export function shortRupees(n) {
  const f = (v) => String(Math.round(v * 10) / 10)
  if (n >= 1e7) return `₹${f(n / 1e7)}Cr`
  if (n >= 1e5) return `₹${f(n / 1e5)}L`
  if (n >= 1000) return `₹${f(n / 1000)}k`
  return `₹${f(n)}`
}

// Rounds the chart maximum up to a clean number so the gridline labels are readable.
export function niceMax(v) {
  if (!(v > 0)) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 4, 5, 10].map((m) => m * p).find((x) => x >= v)
}
