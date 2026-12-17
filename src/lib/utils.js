import { LOW_STOCK, BESTSELLER_MIN_SOLD, NEW_ARRIVAL_DAYS } from './constants.js'

export const formatPrice = (n) => '₹' + Number(n).toLocaleString('en-IN')
export const discountPct = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0)
// Amount saved against the MRP (0 when there is no discount). Rounded to paise to avoid float noise.
export const savingsAmount = (price, mrp) => (mrp > price ? Math.round((mrp - price) * 100) / 100 : 0)
export const stockInfo = (stock) =>
  stock <= 0
    ? { label: 'Out of stock', cls: 'text-red-700' }
    : stock <= 5
    ? { label: `Only ${stock} left`, cls: 'text-orange-700' }
    : { label: 'In stock', cls: 'text-green-700' }

// Badges a product has earned, most important first. Out-of-stock products get none (the card shows "Out of stock").
// Derived only from real fields: stock, sold (sold_count) and createdAt (created_at).
export function productBadges(p, now = Date.now()) {
  if (!p || !(p.stock > 0)) return []
  const out = []
  if (p.stock <= LOW_STOCK) out.push({ key: 'limited', label: 'Limited Stock' })
  if (p.sold >= BESTSELLER_MIN_SOLD) out.push({ key: 'bestseller', label: 'Bestseller' })
  const born = p.createdAt ? new Date(p.createdAt).getTime() : NaN
  if (Number.isFinite(born) && now - born >= 0 && now - born <= NEW_ARRIVAL_DAYS * 86_400_000) out.push({ key: 'new', label: 'New Arrival' })
  return out
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

// Shown only until Shop Settings load from the database.
export const DEFAULT_SETTINGS = {
  shopName: 'RK MOBILE', ownerName: 'Rahul Kumar Gupta', phone: '', whatsapp: '',
  address: 'Revtipur Dumderwa, Ghazipur, Uttar Pradesh, India', hours: '9:00 AM – 8:00 PM (Daily)',
  mapsUrl: '', facebook: '', instagram: '', youtube: '', codEnabled: true,
}

// Returns null when no WhatsApp number is configured (callers hide/disable the button).
export const buildWhatsappUrl = (number, text = '') => {
  const num = String(number || '').replace(/\D/g, '')
  return num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : null
}

// Only http(s) links are ever rendered as links (the map link comes from Shop Settings). Returns the cleaned URL or null.
export const safeHttpUrl = (u) => { try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.href : null } catch { return null } }
// A WhatsApp number is only offered when it looks like a real one (10 to 15 digits, country code included).
export const isValidWhatsapp = (n) => /^\d{10,15}$/.test(String(n || '').replace(/\D/g, ''))
