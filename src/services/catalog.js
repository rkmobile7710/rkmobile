import { supabase } from '../lib/supabase.js'
import { UUID_RE } from '../lib/constants.js'
import { mapProduct, mapCategory, mapBanner, mapSettings } from './mappers.js'

export const PRODUCT_SELECT = '*, categories(id, name, slug, icon), product_images(id, storage_path, sort_order)'

// List/card queries do not need description or specs, and a card shows only the first image.
const LIST_COLS = 'id, name, sku, brand, price, mrp, stock, category_id, is_featured, is_published, rating_avg, review_count, sold_count, discount_pct, created_at'
const imgFirst = 'product_images(id, storage_path, sort_order)'
const catSel = (inner) => (inner ? 'categories!inner(id, name, slug, icon)' : 'categories(id, name, slug, icon)')
const listSelect = (inner = false) => `${LIST_COLS}, ${catSel(inner)}, ${imgFirst}`
// Cards show the first photo and swap to the second on hover, so two photos per product are fetched for lists.
const firstImage = (q) => q.order('sort_order', { referencedTable: 'product_images' }).limit(2, { referencedTable: 'product_images' })
export const PAGE_SIZE = 12

// Characters that have a meaning inside a PostgREST filter string are removed from the search text.
export const cleanSearch = (q) => String(q || '').replace(/[%*,()\\:"'`;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)

const SORTS = {
  'price-asc': [['price', true], ['created_at', false]], 'price-desc': [['price', false], ['created_at', false]],
  newest: [['created_at', false]], popular: [['sold_count', false], ['review_count', false], ['created_at', false]],
  discount: [['discount_pct', false], ['created_at', false]],
}

// One page of the storefront listing, filtered / sorted / counted by the database.
export async function fetchProductsPage({ q = '', category = '', maxPrice = 0, minRating = 0, sort = '', page = 1, pageSize = PAGE_SIZE } = {}) {
  let query = supabase.from('products').select(listSelect(!!category), { count: 'exact' }).eq('is_published', true)
  if (category) query = query.eq('categories.slug', category)
  const text = cleanSearch(q)
  if (text) query = query.or(`name.ilike.*${text}*,brand.ilike.*${text}*,sku.ilike.*${text}*`)
  if (maxPrice > 0) query = query.lte('price', maxPrice)
  if (minRating > 0) query = query.gte('rating_avg', minRating)
  for (const [col, asc] of SORTS[sort] || SORTS.newest) query = query.order(col, { ascending: asc })
  const from = (Math.max(1, page) - 1) * pageSize
  const { data, error, count } = await firstImage(query.range(from, from + pageSize - 1))
  if (error) throw error
  return { items: data.map(mapProduct), total: count || 0, page: Math.max(1, page), pageSize }
}

// The whole published catalogue (list columns + two photos per product), read in chunks of 1000 (the API's row cap).
// The listing page, filters, search and suggestions all work on this one cached result, so every filter / sort /
// keystroke is instant and needs no further request. Read-only: it uses the same table and policies as the queries above.
const CHUNK = 1000, MAX_CHUNKS = 20
export async function fetchCatalogue() {
  const rows = []
  for (let i = 0; i < MAX_CHUNKS; i++) {
    const from = i * CHUNK
    const { data, error } = await firstImage(supabase.from('products').select(listSelect()).eq('is_published', true)
      .order('created_at', { ascending: false }).order('id').range(from, from + CHUNK - 1))
    if (error) throw error
    rows.push(...data)
    if (data.length < CHUNK) break
  }
  return rows.map(mapProduct)
}

// Cart and wishlist only need the products they contain.
export async function fetchProductsByIds(ids) {
  const list = [...new Set(ids)].filter((x) => UUID_RE.test(x)).slice(0, 100)
  if (!list.length) return []
  const { data, error } = await firstImage(supabase.from('products').select(listSelect()).in('id', list).eq('is_published', true))
  if (error) throw error
  return data.map(mapProduct)
}

// Home page sections: five tiny queries (4 rows each) instead of downloading the whole catalogue.
export async function fetchHomeProducts() {
  const base = (inner) => supabase.from('products').select(listSelect(inner)).eq('is_published', true)
  const run = async (q) => { const { data, error } = await firstImage(q.limit(4)); if (error) throw error; return data.map(mapProduct) }
  const [featured, bestSellers, newest, offers, accessories] = await Promise.all([
    run(base().eq('is_featured', true).order('created_at', { ascending: false })),
    run(base().gt('sold_count', 0).order('sold_count', { ascending: false })),
    run(base().order('created_at', { ascending: false })),
    run(base().gt('discount_pct', 0).order('discount_pct', { ascending: false })),
    run(base(true).not('categories.slug', 'in', '(smartphones,keypad-phones)').order('created_at', { ascending: false })),
  ])
  return { featured, bestSellers, newest, offers, accessories }
}

export async function fetchRelated(categoryId, excludeId) {
  if (!UUID_RE.test(categoryId || '')) return []
  const { data, error } = await firstImage(supabase.from('products').select(listSelect()).eq('is_published', true).eq('category_id', categoryId).neq('id', excludeId).order('sold_count', { ascending: false }).limit(4))
  if (error) throw error
  return data.map(mapProduct)
}

export async function fetchCategoryCounts() {
  const { data, error } = await supabase.rpc('category_counts')
  if (error) throw error
  return Object.fromEntries(data.map((r) => [r.category_id, Number(r.n)]))
}

// Full product list: used only by the admin panel (see services/admin.js).
export async function fetchProducts() {
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('is_published', true).order('created_at', { ascending: false })
  if (error) throw error
  return data.map(mapProduct)
}

export async function fetchProduct(id) {
  if (!UUID_RE.test(id)) return null
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).eq('is_published', true).maybeSingle()
  if (error) throw error
  return data ? mapProduct(data) : null
}

export async function fetchCategories() {
  const { data, error } = await supabase.from('categories').select('*').eq('is_visible', true).order('sort_order').order('name')
  if (error) throw error
  return data.map(mapCategory)
}

export async function fetchBanners() {
  const { data, error } = await supabase.from('banners').select('*').eq('is_active', true).order('sort_order').order('created_at', { ascending: false })
  if (error) throw error
  return data.map(mapBanner)
}

export async function fetchSettings() {
  const { data, error } = await supabase.from('shop_settings').select('*').eq('id', 1).maybeSingle()
  if (error) throw error
  return data ? mapSettings(data) : null
}

const reviewRow = (r) => ({ id: r.id, name: r.customer_name, rating: r.rating, text: r.comment || '', verified: r.is_verified, date: r.created_at, productName: r.products?.name || '' })

export async function fetchProductReviews(productId) {
  if (!UUID_RE.test(productId)) return []
  const { data, error } = await supabase.from('reviews').select('id, customer_name, rating, comment, is_verified, created_at, image_paths')
    .eq('product_id', productId).eq('status', 'approved').order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return data.map((r) => ({ ...reviewRow(r), imagePaths: r.image_paths || [] }))
}

export async function fetchTestimonials() {
  const { data, error } = await supabase.from('reviews').select('id, customer_name, rating, comment, is_verified, created_at, products(name)')
    .eq('status', 'approved').gte('rating', 4).not('comment', 'is', null).order('created_at', { ascending: false }).limit(6)
  if (error) throw error
  return data.filter((r) => (r.comment || '').trim().length >= 5).slice(0, 3).map(reviewRow)
}
