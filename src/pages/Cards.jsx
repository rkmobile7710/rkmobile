import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import CardPreview from '../components/CardPreview.jsx'
import Lightbox from '../components/Lightbox.jsx'
import { loadCards, cardLabel } from '../services/cards.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useSeo } from '../hooks/useSeo.js'

export default function Cards() {
  useSeo({ title: 'Wedding Card Samples', description: 'Wedding card samples with card numbers at RK MOBILE, Ghazipur.' })
  const { settings, waLink } = useSettings()
  const [cards, setCards] = useState(null); const [error, setError] = useState(false)
  const [find, setFind] = useState(''); const [open, setOpen] = useState(null)
  useEffect(() => { loadCards({ onlyVisible: true }).then(setCards).catch(() => setError(true)) }, [])

  const n = Number(find.replace(/\D/g, ''))
  const list = (cards || []).filter((c) => !n || c.card_no === n)

  const photos = list.filter((c) => !c.isPdf)

  return (
    <div className="container-x py-6">
      <h1 className="text-3xl font-bold text-navy">Wedding card samples</h1>
      <p className="mt-1 text-slate-600">Pick a card and send us its number.</p>
      <input className="input mt-4 max-w-xs" inputMode="numeric" aria-label="Search by card number" placeholder="Search by card number" value={find} onChange={(e) => { setFind(e.target.value); setOpen(null) }} />
      {error ? <p className="mt-6 text-red-600">Cards could not load. Please refresh the page.</p>
        : !cards ? <p className="mt-6 text-slate-500">Loading…</p>
        : !list.length ? <p className="mt-6 text-slate-500">{n ? 'No card with this number.' : 'Samples will be added soon.'}</p> : (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{list.map((c) => {
            const wa = waLink(`Hello ${settings.shopName}, I like wedding ${cardLabel(c.card_no)}. Please share details.`)
            return (
              <div key={c.id} className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-100">
                {c.isPdf
                  ? <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Open PDF of ${cardLabel(c.card_no)}`}><CardPreview card={c} /></a>
                  : <button type="button" onClick={() => setOpen(photos.indexOf(c))} aria-label={`View ${cardLabel(c.card_no)}`}><CardPreview card={c} label={cardLabel(c.card_no)} /></button>}
                <div className="space-y-2 p-3">
                  <p className="font-bold text-navy">{cardLabel(c.card_no)}</p>
                  {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-700 text-white hover:bg-green-800"><MessageCircle size={16} /> WhatsApp</a>}
                </div>
              </div>)
          })}</div>)}
      <Lightbox images={photos.map((c) => ({ url: c.url, alt: cardLabel(c.card_no) }))} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </div>
  )
}
