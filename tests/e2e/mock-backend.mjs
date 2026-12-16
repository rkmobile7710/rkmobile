// A tiny in-memory stand-in for Supabase (PostgREST + auth + storage) used ONLY by the browser smoke test.
// It supports the filters this app uses. It is NOT the real database: real rules (RLS, triggers) are tested by supabase/tests/*.sql.
import { randomUUID } from 'node:crypto'

export const HOST = 'https://mock.supabase.co'
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const now = '2026-12-01T10:00:00Z'

export const categories = ['smartphones', 'keypad-phones', 'chargers', 'earphones', 'cases', 'cables', 'power-banks', 'screen-guards', 'speakers'].map((slug, i) => ({
  id: id(100 + i), name: slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), slug, icon: 'Package', image_path: null, is_visible: true, sort_order: i, created_at: now }))

export const products = Array.from({ length: 30 }, (_, i) => {
  const cat = categories[i % categories.length]
  const price = 199 + i * 110, mrp = i % 3 === 0 ? price : price + 150
  return { id: id(i + 1), name: `Test Product ${i + 1} with a rather long name to check wrapping on small cards`, sku: `SKU-${i + 1}`, brand: ['Mi', 'Boat', 'Samsung', 'Realme'][i % 4], description: 'Genuine product with warranty. '.repeat(4),
    price, mrp, stock: i === 4 ? 0 : i === 5 ? 2 : 20, specs: { Warranty: '1 year' }, category_id: cat.id, is_featured: i < 5, is_published: i !== 29,
    rating_avg: i === 1 ? 4.5 : i === 2 ? 3.8 : 0, review_count: i === 1 ? 12 : i === 2 ? 5 : 0, sold_count: i < 4 ? 10 - i : 0, created_at: `2026-11-${String(30 - i).padStart(2, '0')}T10:00:00Z`, updated_at: now,
    discount_pct: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
    product_images: i % 4 === 0 ? [0, 1, 2].map((k) => ({ id: id(500 + i * 3 + k), storage_path: `p/${i}-${k}.webp`, sort_order: k })) : i % 2 === 0 ? [{ id: id(500 + i * 3), storage_path: `p/${i}.webp`, sort_order: 0 }] : [] }
})

const settings = { id: 1, shop_name: 'RK MOBILE', owner_name: 'Owner', phone: '9876543210', whatsapp_number: '919876543210', address: 'Revtipur Dumderwa, Ghazipur, Uttar Pradesh, India',
  opening_hours: '9:00 AM – 8:00 PM (Daily)', maps_url: '', facebook_url: '', instagram_url: '', youtube_url: '', cod_enabled: true }
const banners = [{ id: id(900), title: 'Big Sale', subtitle: 'Up to 40% off', cta_text: 'Shop now', link_url: '/products', image_path: null, is_active: true, sort_order: 0 }]
export const ADMIN = { id: id(7000), email: 'admin@example.com' }

const seedOrders = Array.from({ length: 25 }, (_, i) => ({ id: id(8000 + i), order_number: `RK-SEED-${i + 1}`, customer_name: 'Customer Name', customer_phone: '9876543210', delivery_address: i % 2 ? '12 Main Road, Near Market' : null,
  city: 'Ghazipur', state: 'Uttar Pradesh', pincode: '233001', payment_method: i % 2 ? 'cod' : 'shop_pickup', payment_status: 'unpaid', status: 'pending', created_at: now, notes: '',
  subtotal: 1000, discount_total: 100, total: 900, user_id: id(7001), order_items: [{ id: id(9000 + i), product_id: id(1), product_name: 'Test Product 1 with a long name', quantity: 2, unit_price: 450, unit_mrp: 500 }] }))
const seedBookings = Array.from({ length: 3 }, (_, i) => ({ id: id(8500 + i), customer_name: 'Ravi', customer_phone: '9876500000', service_key: 'repair', service_title: 'Mobile Repair', device_model: 'Phone X', details: 'Screen broken', status: 'pending', created_at: now, user_id: null }))
const state = { orders: seedOrders, bookings: seedBookings }
export const placed = () => state.orders

const get = (row, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), row)
function matches(row, key, val) {
  const m = val.match(/^(not\.)?(eq|neq|gt|gte|lt|lte|in|ilike|is)\.(.*)$/)
  if (!m) return true
  const [, neg, op, arg] = m
  let v = key.includes('.') ? get({ ...row, categories: categories.find((c) => c.id === row.category_id) }, key) : row[key]
  let r
  if (op === 'eq') r = String(v) === arg; else if (op === 'neq') r = String(v) !== arg
  else if (op === 'gt') r = Number(v) > Number(arg); else if (op === 'gte') r = Number(v) >= Number(arg)
  else if (op === 'lt') r = Number(v) < Number(arg); else if (op === 'lte') r = Number(v) <= Number(arg)
  else if (op === 'in') r = arg.replace(/^\(|\)$/g, '').split(',').includes(String(v))
  else if (op === 'ilike') r = String(v ?? '').toLowerCase().includes(arg.replace(/\*/g, '').toLowerCase())
  else if (op === 'is') r = (arg === 'null' ? v == null : String(v) === arg)
  return neg ? !r : r
}

function query(table, rows, params, headers) {
  let out = rows.map((r) => (table === 'products' ? { ...r, categories: categories.find((c) => c.id === r.category_id) } : r))
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset'].includes(k) || k.includes('.order') || k.includes('.limit')) continue
    if (k === 'or') { const parts = v.replace(/^\(|\)$/g, '').split(','); out = out.filter((r) => parts.some((p) => { const [col, ...rest] = p.split('.'); return matches(r, col, rest.join('.')) })); continue }
    out = out.filter((r) => matches(r, k, v))
  }
  // inner join on categories: drop products whose category failed the filter is handled above; sort
  const ord = params.find(([k]) => k === 'order')?.[1]
  if (ord) for (const o of ord.split(',').reverse()) { const [col, dir] = o.split('.'); out = [...out].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1)) }
  const total = out.length
  const off = Number(params.find(([k]) => k === 'offset')?.[1] || 0), lim = params.find(([k]) => k === 'limit')?.[1]
  out = out.slice(off, lim ? off + Number(lim) : undefined)
  return { out, total, off }
}

const tables = () => ({ products, categories, banners, shop_settings: [settings], reviews: [], orders: state.orders, service_bookings: state.bookings, wishlists: [],
  profiles: [{ id: ADMIN.id, full_name: 'Test Admin', phone: '9999999999', role: 'admin' }], product_images: [], testimonials: [] })

export async function handle(route) {
  const req = route.request(), url = new URL(req.url())
  const json = (status, body, extra = {}) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', ...extra }, body: JSON.stringify(body) })
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } })
  const p = url.pathname
  if (p.startsWith('/storage/v1/object/public/')) {
    const label = p.split('/').pop().replace('.webp', ''), hue = [...label].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><rect width="800" height="800" fill="#fff"/><rect x="250" y="90" width="300" height="620" rx="44" fill="hsl(${hue},55%,42%)"/><rect x="270" y="125" width="260" height="550" rx="26" fill="hsl(${hue},60%,72%)"/><circle cx="400" cy="660" r="16" fill="#fff"/><text x="400" y="400" font-size="46" text-anchor="middle" font-family="sans-serif" fill="#101827">${label}</text></svg>`
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: svg })
  }
  if (p.startsWith('/auth/v1/user')) return json(200, { id: ADMIN.id, email: ADMIN.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now })
  if (p.startsWith('/auth/v1/')) return json(400, { error: 'unsupported', error_description: 'Mock auth: only the stored session works' })
  if (p.startsWith('/rest/v1/rpc/')) {
    const fn = p.split('/').pop(), body = req.postData() ? JSON.parse(req.postData()) : {}
    if (fn === 'category_counts') return json(200, categories.map((c) => ({ category_id: c.id, n: products.filter((x) => x.category_id === c.id && x.is_published).length })))
    if (fn === 'review_summary') return json(200, { total: 0, average: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } })
    if (fn === 'place_order') {
      const items = body.p_items || []; let subtotal = 0, total = 0
      for (const it of items) { const pr = products.find((x) => x.id === it.id || x.id === it.product_id); const q = it.qty ?? it.quantity; subtotal += pr.mrp * q; total += pr.price * q }
      const n = state.orders.length + 1
      const o = { id: randomUUID(), order_number: `RK-TEST-${n}`, total, subtotal, discount: subtotal - total, payment_method: body.p_payment_method }
      state.orders.push({ ...o, body }); return json(200, { order_id: o.id, order_number: o.order_number, total, subtotal, discount: subtotal - total, payment_method: o.payment_method })
    }
    return json(200, null)
  }
  if (p.startsWith('/rest/v1/')) {
    const table = p.split('/')[3], t = tables()
    if (!t[table]) return json(404, { message: `unknown table ${table}` })
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return json(201, [])
    const { out, total, off } = query(table, t[table], [...url.searchParams.entries()], req.headers())
    const wantsOne = (req.headers().accept || '').includes('vnd.pgrst.object')
    const range = { 'content-range': `${out.length ? off : '*'}${out.length ? `-${off + out.length - 1}` : ''}/${total}` }
    if (wantsOne) return out.length === 1 ? json(200, out[0]) : json(406, { code: 'PGRST116', message: 'no rows' })
    if (req.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...range, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' } })
    return json(200, out, range)
  }
  return json(404, {})
}

export const adminSession = () => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ADMIN.id, role: 'authenticated', exp })}.sig`
  return { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { id: ADMIN.id, aud: 'authenticated', role: 'authenticated', email: ADMIN.email, app_metadata: {}, user_metadata: {}, created_at: now } }
}
