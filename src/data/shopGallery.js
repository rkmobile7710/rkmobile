// Shop Gallery content.
//
// REAL PHOTOS: copy the image files into  public/gallery/  and list them below, for example
//   interior: [{ src: '/gallery/interior-1.jpg', alt: 'Inside the RK MOBILE shop' }],
// Nothing is invented here: while a heading has no photos the site shows a clearly marked "Photo coming soon" placeholder.
//
// "Mobile accessories" also shows real product photos from the live catalogue automatically (see Home.jsx), so you can
// leave `accessories` empty unless you have your own shop-shelf photos to add.
export const shopPhotos = {
  interior: [],
  accessories: [],
  repair: [],
  printing: [],
}

// Tabs, in display order. `icon` is a lucide-react icon name resolved in ShopGallery.jsx.
export const galleryTabs = [
  { id: 'interior', label: 'Shop Interior', icon: 'Store', tone: 'from-slate-500 to-slate-800', placeholder: 'Shop interior' },
  { id: 'accessories', label: 'Mobile Accessories', icon: 'Headphones', tone: 'from-amber-400 to-orange-600', placeholder: 'Mobile accessories' },
  { id: 'repair', label: 'Repair Services', icon: 'Wrench', tone: 'from-blue-500 to-indigo-700', placeholder: 'Repair services' },
  { id: 'printing', label: 'Printing Services', icon: 'Printer', tone: 'from-rose-400 to-pink-700', placeholder: 'Printing services' },
]

export const PLACEHOLDERS_PER_TAB = 2

// Builds the tiles for one tab: real photos when there are any, otherwise clearly marked placeholders.
// `extra` = real photos found elsewhere (product photos for accessories). Returns [{ id, tab, placeholder, url?, alt }].
export function tilesFor(tab, extra = [], photos = shopPhotos) {
  const own = (photos[tab.id] || []).filter((p) => p && p.src).map((p, i) => ({ id: `${tab.id}-own-${i}`, tab: tab.id, url: p.src, alt: p.alt || tab.label }))
  const real = [...own, ...extra.filter((p) => p && p.url).map((p, i) => ({ id: `${tab.id}-x-${i}`, tab: tab.id, url: p.url, alt: p.alt || tab.label }))]
  if (real.length) return real
  return Array.from({ length: PLACEHOLDERS_PER_TAB }, (_, i) => ({ id: `${tab.id}-ph-${i}`, tab: tab.id, placeholder: true, alt: tab.placeholder }))
}
