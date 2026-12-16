export const LOW_STOCK = 5

// Storefront badges are DERIVED from fields products already have (no new database columns):
//   Bestseller  = sold_count >= BESTSELLER_MIN_SOLD     New Arrival = created within NEW_ARRIVAL_DAYS     Limited Stock = stock <= LOW_STOCK
export const BESTSELLER_MIN_SOLD = 10
export const NEW_ARRIVAL_DAYS = 30

// [db value, label shown in the UI]
export const ORDER_STATUS_LIST = [
  ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['processing', 'Processing'],
  ['ready_for_pickup', 'Ready for Pickup'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'],
]
export const ORDER_STATUSES = ORDER_STATUS_LIST.map(([, l]) => l)
export const STATUS_LABEL = Object.fromEntries(ORDER_STATUS_LIST)
export const STATUS_VALUE = Object.fromEntries(ORDER_STATUS_LIST.map(([v, l]) => [l, v]))
export const PAYMENT_LABEL = { cod: 'Cash on Delivery', shop_pickup: 'Shop Pickup', whatsapp: 'WhatsApp Confirmation', online: 'Online Payment' }

export const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024           // what the storage bucket accepts (after compression)
export const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024       // what a person may pick; it is shrunk in the browser before upload

export const BUCKETS = { product: 'product-images', category: 'category-images', banner: 'banners', review: 'review-images' }

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Full class names must appear literally so Tailwind keeps them.
export const TONES = [
  'from-blue-500 to-indigo-700', 'from-amber-400 to-orange-600', 'from-teal-400 to-cyan-700', 'from-rose-400 to-pink-700',
  'from-slate-500 to-slate-800', 'from-emerald-400 to-green-700', 'from-violet-500 to-purple-800',
]
export const BANNER_TONES = [
  'from-blue-600 via-blue-700 to-navy', 'from-navy via-slate-800 to-blue-800', 'from-amber-500 via-orange-600 to-rose-700',
]
export const toneFor = (key = '') => {
  let h = 0
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[h % TONES.length]
}

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Lakshadweep', 'Puducherry',
]

// Customer-facing wording for each order status (what it means for the buyer).
export const STATUS_HELP = {
  pending: 'We have received your order and will confirm it shortly.',
  confirmed: 'Your order is confirmed and stock is reserved for you.',
  processing: 'We are preparing your order.',
  ready_for_pickup: 'Your order is ready. Please collect it from the shop.',
  shipped: 'Your order is on its way.',
  delivered: 'Your order has been delivered. Thank you for shopping with us!',
  cancelled: 'This order was cancelled.',
}

export const BOOKING_STATUS_LIST = [['new', 'New'], ['contacted', 'Contacted'], ['in_progress', 'In progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled']]
export const BOOKING_STATUS_LABEL = Object.fromEntries(BOOKING_STATUS_LIST)
