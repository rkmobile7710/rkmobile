// Pure helpers for search-engine data (no browser APIs, so they can be unit tested).

export const clip = (text, n = 155) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'
}

const DAY = { mon: 'Mo', tue: 'Tu', wed: 'We', thu: 'Th', fri: 'Fr', sat: 'Sa', sun: 'Su' }
const DAY_ORDER = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const to24 = (h, m, ap) => {
  let hh = Number(h) % 12
  if (/p/i.test(ap || '')) hh += 12
  if (!ap && Number(h) === 12) hh = 12
  return `${String(hh).padStart(2, '0')}:${m || '00'}`
}

// "9:00 AM – 8:00 PM (Daily)" -> ["Mo-Su 09:00-20:00"]; "10 AM - 7 PM (Mon-Sat)" -> ["Mo-Sa 10:00-19:00"]
// Anything it cannot read confidently gives [] and the field is simply left out of the structured data.
export function parseOpeningHours(text) {
  const s = String(text || '')
  const t = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[-–—to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i)
  if (!t) return []
  const open = to24(t[1], t[2], t[3] || t[6]), close = to24(t[4], t[5], t[6])
  let days = 'Mo-Su'
  const range = s.match(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*(?:-|–|to)\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*/i)
  if (range) {
    const a = DAY[range[1].toLowerCase()], b = DAY[range[2].toLowerCase()]
    if (DAY_ORDER.indexOf(a) > DAY_ORDER.indexOf(b)) return []
    days = `${a}-${b}`
  } else if (!/daily|every ?day|all days|7 days/i.test(s)) return []
  return [`${days} ${open}-${close}`]
}

export function localBusinessLd(settings, origin, logoUrl) {
  const hours = parseOpeningHours(settings.hours)
  const sameAs = [settings.facebook, settings.instagram, settings.youtube].filter((u) => /^https:\/\//.test(u || ''))
  const ld = {
    '@context': 'https://schema.org', '@type': 'MobilePhoneStore',
    name: settings.shopName, url: origin, image: logoUrl || undefined,
    address: { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'IN' },
  }
  if (settings.phone) ld.telephone = settings.phone
  if (hours.length) ld.openingHours = hours
  if (sameAs.length) ld.sameAs = sameAs
  if (/^https:\/\//.test(settings.mapsUrl || '')) ld.hasMap = settings.mapsUrl
  return ld
}

// aggregateRating is added ONLY when real approved reviews exist (never invented).
export function productLd(p, origin, shopName) {
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku || undefined,
    description: clip(p.description || p.name, 300),
    image: p.images.map((i) => i.url).filter(Boolean),
    brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
    offers: {
      '@type': 'Offer', url: `${origin}/products/${p.id}`, priceCurrency: 'INR', price: p.price.toFixed(2),
      availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: shopName },
    },
  }
  if (p.reviews > 0 && p.rating > 0) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: p.rating.toFixed(1), reviewCount: p.reviews }
  return ld
}
