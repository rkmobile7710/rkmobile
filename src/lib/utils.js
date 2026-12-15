export const formatPrice = (n) => '₹' + Number(n).toLocaleString('en-IN')
export const discountPct = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0)
export const stockInfo = (stock) =>
  stock <= 0
    ? { label: 'Out of stock', cls: 'text-red-600' }
    : stock <= 5
    ? { label: `Only ${stock} left`, cls: 'text-orange-600' }
    : { label: 'In stock', cls: 'text-green-600' }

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
