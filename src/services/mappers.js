import { supabase } from '../lib/supabase.js'
import { BUCKETS, STATUS_LABEL, PAYMENT_LABEL, BANNER_TONES, toneFor } from '../lib/constants.js'

export const publicUrl = (bucket, path) => (path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null)
const img = (bucket, path) => (path ? { path, url: publicUrl(bucket, path) } : null)

export const mapCategory = (r) => ({
  id: r.id, name: r.name, slug: r.slug, icon: r.icon || 'Package', tone: toneFor(r.slug),
  image: img(BUCKETS.category, r.image_path), visible: r.is_visible, order: r.sort_order,
})

export const mapProduct = (r) => {
  const cat = r.categories
  const specs = r.specs && typeof r.specs === 'object' ? r.specs : {}
  return {
    id: r.id, name: r.name, sku: r.sku, brand: r.brand || '', description: r.description || '',
    price: Number(r.price), mrp: Number(r.mrp), stock: r.stock,
    specs, specList: Object.entries(specs).map(([k, v]) => ({ k, v: String(v) })),
    category: r.category_id, categorySlug: cat?.slug || '', categoryName: cat?.name || '',
    featured: r.is_featured, published: r.is_published,
    discountPct: r.discount_pct ?? (Number(r.mrp) > Number(r.price) ? Math.round(((r.mrp - r.price) / r.mrp) * 100) : 0),
    rating: Number(r.rating_avg) || 0, reviews: r.review_count || 0, sold: r.sold_count || 0, createdAt: r.created_at,
    images: [...(r.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ id: i.id, path: i.storage_path, url: publicUrl(BUCKETS.product, i.storage_path) })),
    icon: cat?.icon || 'Package', tone: toneFor(cat?.slug || r.id),
  }
}

export const mapBanner = (r, i = 0) => ({
  id: r.id, title: r.title, text: r.subtitle || '', cta: r.cta_text, link: r.link_url,
  image: img(BUCKETS.banner, r.image_path), visible: r.is_active, order: r.sort_order, tone: BANNER_TONES[i % BANNER_TONES.length],
})

export const mapReview = (r) => ({
  id: r.id, pid: r.product_id, productName: r.products?.name || 'Removed product', customer: r.customer_name,
  rating: r.rating, text: r.comment || '', verified: r.is_verified, status: r.status, date: r.created_at,
  imagePaths: r.image_paths || [], images: (r.image_paths || []).map((p) => publicUrl(BUCKETS.review, p)),
})

export const mapOrder = (r) => ({
  id: r.id, number: r.order_number, customer: r.customer_name, phone: r.customer_phone,
  address: r.delivery_address ? [r.delivery_address, r.city, r.state, r.pincode].filter(Boolean).join(', ') : 'Shop Pickup',
  addressParts: { address: r.delivery_address || '', city: r.city || '', state: r.state || '', pincode: r.pincode || '' },
  isPickup: r.payment_method === 'shop_pickup',
  paymentMethod: r.payment_method, payment: PAYMENT_LABEL[r.payment_method] || r.payment_method, paymentStatus: r.payment_status,
  statusValue: r.status, status: STATUS_LABEL[r.status] || r.status, date: r.created_at, notes: r.notes || '',
  subtotal: Number(r.subtotal), discount: Number(r.discount_total), total: Number(r.total),
  items: (r.order_items || []).map((i) => ({ id: i.id, pid: i.product_id, name: i.product_name, qty: i.quantity, price: Number(i.unit_price), mrp: Number(i.unit_mrp) })),
})

export const mapBooking = (r) => ({
  id: r.id, ref: r.id.slice(0, 8).toUpperCase(), name: r.customer_name, phone: r.customer_phone, serviceKey: r.service_key, service: r.service_title,
  device: r.device_model || '', details: r.details || '', status: r.status, date: r.created_at, userId: r.user_id,
})

export const mapSettings = (r) => ({
  shopName: r.shop_name, ownerName: r.owner_name, phone: r.phone || '', whatsapp: r.whatsapp_number || '',
  address: r.address, hours: r.opening_hours, mapsUrl: r.maps_url || '', facebook: r.facebook_url || '',
  instagram: r.instagram_url || '', youtube: r.youtube_url || '', codEnabled: r.cod_enabled,
})
