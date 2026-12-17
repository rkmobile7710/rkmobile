import { useMemo, useState } from 'react'
import { Store, Headphones, Wrench, Printer, LayoutGrid, ZoomIn, ImageOff } from 'lucide-react'
import Lightbox from './Lightbox.jsx'
import { galleryTabs, tilesFor } from '../data/shopGallery.js'

const ICONS = { Store, Headphones, Wrench, Printer }
const SPAN = ['sm:col-span-2 sm:row-span-2', '', '', '', 'sm:col-span-2', '', '', '']

// A tile is either a real photo (opens the viewer) or a plainly labelled placeholder (not clickable).
function Tile({ t, tab, k, onOpen }) {
  const Icon = ICONS[tab.icon] || Store
  if (t.placeholder) {
    return (
      <div className={`relative flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl bg-gradient-to-br ${tab.tone} p-3 text-center text-white shadow-card ${SPAN[k] || ''}`} data-testid="gallery-placeholder">
        <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" aria-hidden="true" />
        <span className="absolute left-2 top-2 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">Placeholder</span>
        <Icon size={34} strokeWidth={1.5} className="relative text-white/90" aria-hidden="true" />
        <p className="relative text-sm font-semibold">{t.alt}</p>
        <p className="relative flex items-center gap-1 text-xs text-white/80"><ImageOff size={12} aria-hidden="true" /> Photo coming soon</p>
      </div>
    )
  }
  return (
    <button type="button" onClick={() => onOpen(t)} aria-label={`View photo: ${t.alt}`} data-testid="gallery-photo" className={`group relative overflow-hidden rounded-2xl bg-slate-200 shadow-card ${SPAN[k] || ''}`}>
      <img src={t.url} alt={t.alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
      <span className="absolute inset-0 flex items-end bg-gradient-to-t from-navy/70 via-transparent to-transparent p-3 text-left text-xs font-semibold text-white opacity-0 transition duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"><span className="line-clamp-2 flex-1">{t.alt}</span><ZoomIn size={18} aria-hidden="true" /></span>
    </button>
  )
}

// accessoryPhotos: real product photos [{ url, alt }] from the catalogue, shown under "Mobile accessories".
export default function ShopGallery({ accessoryPhotos = [] }) {
  const [tabId, setTabId] = useState('all')
  const [viewer, setViewer] = useState(null)
  const perTab = useMemo(() => Object.fromEntries(galleryTabs.map((t) => [t.id, tilesFor(t, t.id === 'accessories' ? accessoryPhotos : [])])), [accessoryPhotos])
  const tabById = useMemo(() => Object.fromEntries(galleryTabs.map((t) => [t.id, t])), [])

  const tiles = useMemo(() => (tabId === 'all'
    ? galleryTabs.flatMap((t) => perTab[t.id].slice(0, 2))         // a taste of every heading
    : perTab[tabId].slice(0, 8)), [tabId, perTab])
  const photos = useMemo(() => tiles.filter((t) => !t.placeholder).map((t) => ({ url: t.url, alt: t.alt })), [tiles])
  const open = (t) => setViewer(photos.findIndex((p) => p.url === t.url))
  const allPlaceholders = tiles.every((t) => t.placeholder)

  return (
    <div data-testid="shop-gallery">
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Gallery sections">
        {[{ id: 'all', label: 'All', icon: 'all' }, ...galleryTabs].map((t) => {
          const I = t.id === 'all' ? LayoutGrid : ICONS[t.icon], on = tabId === t.id
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} onClick={() => setTabId(t.id)} data-testid={`gal-tab-${t.id}`}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? 'border-brand bg-brand text-white shadow-md shadow-brand/25' : 'border-slate-200 bg-white text-slate-600 hover:border-brand hover:text-brand'}`}>
              <I size={15} aria-hidden="true" /> {t.label}
            </button>
          )
        })}
      </div>
      <div key={tabId} role="tabpanel" className="results-in grid auto-rows-[8.5rem] grid-cols-2 gap-3 sm:auto-rows-[9.5rem] sm:grid-cols-4">
        {tiles.map((t, k) => <Tile key={t.id} t={t} tab={tabById[t.tab]} k={tabId === 'all' ? (k === 0 ? 0 : -1) : k} onOpen={open} />)}
      </div>
      {allPlaceholders && <p className="mt-3 text-center text-xs text-slate-500">Real photos of the shop will appear here. Until then these tiles are placeholders.</p>}
      <Lightbox images={photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />
    </div>
  )
}
