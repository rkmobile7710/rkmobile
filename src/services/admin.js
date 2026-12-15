// Every admin write goes through here. The browser only holds the anon key + the admin's own login;
// the database (RLS + is_admin()) decides whether each call is allowed.
import { supabase } from '../lib/supabase.js'
import { BUCKETS, STATUS_VALUE } from '../lib/constants.js'
import { PRODUCT_SELECT } from './catalog.js'
import { mapProduct, mapCategory, mapBanner, mapOrder, mapReview, mapSettings, mapBooking } from './mappers.js'
import { uploadImage, removeImages } from './storage.js'

const ok = ({ data, error }) => { if (error) throw error; return data }

// ---------- reads ----------
export const loadProducts = async () => ok(await supabase.from('products').select(PRODUCT_SELECT).order('created_at', { ascending: false })).map(mapProduct)
export const loadCategories = async () => ok(await supabase.from('categories').select('*').order('sort_order').order('name')).map(mapCategory)
export const loadBanners = async () => ok(await supabase.from('banners').select('*').order('sort_order').order('created_at', { ascending: false })).map(mapBanner)
export const loadOrders = async () => ok(await supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(500)).map(mapOrder)
export const loadReviews = async () => ok(await supabase.from('reviews').select('*, products(name)').order('created_at', { ascending: false }).limit(500)).map(mapReview)
export const loadBookings = async () => ok(await supabase.from('service_bookings').select('*').order('created_at', { ascending: false }).limit(500)).map(mapBooking)
export const loadSettings = async () => mapSettings(ok(await supabase.from('shop_settings').select('*').eq('id', 1).single()))
export async function loadCustomerCount() {
  const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer')
  if (error) throw error
  return count || 0
}

// ---------- categories ----------
export async function saveCategory(c, existing) {
  const row = { name: c.name.trim(), icon: c.icon || 'Package', is_visible: c.visible }
  let newPath = null
  try {
    if (c.image?.file) { newPath = await uploadImage(BUCKETS.category, c.image.file, 'uploads'); row.image_path = newPath }
    else if (c.image === null) row.image_path = null
    let q
    if (c.id) q = supabase.from('categories').update(row).eq('id', c.id)
    else q = supabase.from('categories').insert({ ...row, sort_order: Number(c.order) || 0 })
    ok(await q.select('id').single())
  } catch (e) { await removeImages(BUCKETS.category, [newPath]); throw e }
  if (existing?.image?.path && (newPath || c.image === null)) await removeImages(BUCKETS.category, [existing.image.path])
}
export async function setCategoryVisible(id, visible) { ok(await supabase.from('categories').update({ is_visible: visible }).eq('id', id).select('id').single()) }
export async function deleteCategory(cat) {
  ok(await supabase.from('categories').delete().eq('id', cat.id).select('id').single())     // FK blocks it while products use it
  await removeImages(BUCKETS.category, [cat.image?.path])
}

// ---------- products ----------
const productRow = (p) => {
  const map = { name: (v) => v.trim(), sku: (v) => v.trim(), brand: (v) => v.trim() || null, description: (v) => v.trim() || null,
    price: Number, mrp: Number, stock: Number, specs: (v) => v, category: (v) => v, featured: Boolean, published: Boolean }
  const col = { category: 'category_id', featured: 'is_featured', published: 'is_published' }
  const row = {}
  for (const k of Object.keys(map)) if (p[k] !== undefined) row[col[k] || k] = map[k](p[k])
  return row
}

async function syncProductImages(productId, images, previous) {
  const keep = new Set(images.filter((i) => i.id).map((i) => i.id))
  const removed = previous.filter((i) => !keep.has(i.id))
  const uploaded = []
  try {
    for (const [idx, im] of images.entries()) {
      if (im.file) {
        const path = await uploadImage(BUCKETS.product, im.file, productId)
        uploaded.push(path)
        ok(await supabase.from('product_images').insert({ product_id: productId, storage_path: path, sort_order: idx }).select('id').single())
      } else if (im.id) {
        const prev = previous.find((x) => x.id === im.id)
        if (prev && previous.indexOf(prev) !== idx) ok(await supabase.from('product_images').update({ sort_order: idx }).eq('id', im.id).select('id').single())
      }
    }
  } catch (e) {
    await removeImages(BUCKETS.product, uploaded)       // do not leave orphan files behind
    throw e
  }
  if (removed.length) {
    ok(await supabase.from('product_images').delete().in('id', removed.map((i) => i.id)).select('id'))
    await removeImages(BUCKETS.product, removed.map((i) => i.path))
  }
}

// `p` may be a full form (create / edit) or a small patch such as { id, stock } or { id, published }.
export async function saveProduct(p, existing) {
  const row = productRow(p)
  let id = p.id
  if (id) {
    if (Object.keys(row).length) ok(await supabase.from('products').update(row).eq('id', id).select('id').single())
  } else {
    id = ok(await supabase.from('products').insert(row).select('id').single()).id
  }
  if (p.images) {
    try { await syncProductImages(id, p.images, existing?.images || []) }
    catch (e) {
      if (!p.id) await supabase.from('products').delete().eq('id', id)   // creation is all-or-nothing
      throw e
    }
  }
  return id
}

export async function deleteProduct(p) {
  ok(await supabase.from('products').delete().eq('id', p.id).select('id').single())
  await removeImages(BUCKETS.product, p.images.map((i) => i.path))
}

// ---------- banners ----------
export async function saveBanner(b, existing) {
  const row = { title: b.title.trim(), subtitle: (b.text || '').trim() || null, cta_text: b.cta.trim(), link_url: b.link.trim(), is_active: b.visible }
  let newPath = null
  try {
    if (b.image?.file) { newPath = await uploadImage(BUCKETS.banner, b.image.file, 'uploads'); row.image_path = newPath }
    else if (b.image === null) row.image_path = null
    const q = b.id ? supabase.from('banners').update(row).eq('id', b.id) : supabase.from('banners').insert({ ...row, sort_order: Number(b.order) || 0 })
    ok(await q.select('id').single())
  } catch (e) { await removeImages(BUCKETS.banner, [newPath]); throw e }
  if (existing?.image?.path && (newPath || b.image === null)) await removeImages(BUCKETS.banner, [existing.image.path])
}
export async function setBannerVisible(id, visible) { ok(await supabase.from('banners').update({ is_active: visible }).eq('id', id).select('id').single()) }
export async function deleteBanner(b) {
  ok(await supabase.from('banners').delete().eq('id', b.id).select('id').single())
  await removeImages(BUCKETS.banner, [b.image?.path])
}

// ---------- orders ----------
// Stock is deducted / restored by a database trigger when the status changes (see orders_apply_stock).
export async function setOrderStatus(id, label) {
  ok(await supabase.from('orders').update({ status: STATUS_VALUE[label] }).eq('id', id).select('id').single())
}

export async function setOrderPaymentStatus(id, status) { ok(await supabase.from('orders').update({ payment_status: status }).eq('id', id).select('id').single()) }

// ---------- inventory ----------
// Atomic "+/- N" inside the database (admin_adjust_stock): safe even if an order is confirmed at the same moment.
export async function adjustStock(productId, delta) { return ok(await supabase.rpc('admin_adjust_stock', { p_product: productId, p_delta: delta })) }

// ---------- service bookings ----------
export async function setBookingStatus(id, status) { ok(await supabase.from('service_bookings').update({ status }).eq('id', id).select('id').single()) }
export async function deleteBooking(id) { ok(await supabase.from('service_bookings').delete().eq('id', id).select('id').single()) }

// ---------- reviews ----------
export async function setReviewStatus(id, status) { ok(await supabase.from('reviews').update({ status }).eq('id', id).select('id').single()) }
export async function deleteReview(r) {
  ok(await supabase.from('reviews').delete().eq('id', r.id).select('id').single())
  await removeImages(BUCKETS.review, r.imagePaths)
}

// ---------- settings ----------
export async function saveSettings(s) {
  const row = {
    shop_name: s.shopName.trim(), owner_name: s.ownerName.trim(), phone: s.phone || null, whatsapp_number: s.whatsapp || null,
    address: s.address.trim(), opening_hours: s.hours.trim(), maps_url: s.mapsUrl.trim() || null,
    facebook_url: s.facebook.trim() || null, instagram_url: s.instagram.trim() || null, youtube_url: s.youtube.trim() || null,
    cod_enabled: s.codEnabled,
  }
  return mapSettings(ok(await supabase.from('shop_settings').update(row).eq('id', 1).select('*').single()))
}
