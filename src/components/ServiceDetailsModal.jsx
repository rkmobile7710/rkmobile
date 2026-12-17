import { CalendarCheck, Check, MessageCircle, X } from 'lucide-react'
import Overlay from './Overlay.jsx'
import { getIcon } from '../lib/icons.js'
import { useSettings } from '../context/SettingsContext.jsx'

// What the booking flow really does (see BookingModal): the request is saved with the shop, the shop calls back, and a
// WhatsApp copy is optional. No prices, durations or promises are shown because none are stored anywhere.
const STEPS = [
  ['Send a request', 'Pick the service and tell us your name and mobile number.'],
  ['We save it with the shop', 'Your booking gets a reference number the shop can see.'],
  ['The shop contacts you', 'We call or message you on the mobile number you gave.'],
]

export default function ServiceDetailsModal({ service: s, onClose, onBook }) {
  const { settings, waLink } = useSettings()
  const Icon = getIcon(s.icon)
  const wa = waLink(`Hello ${settings.shopName}, I want to know more about: ${s.title}`)
  return (
    <Overlay onClose={onClose}>
      {(close) => (
        <div role="dialog" aria-modal="true" aria-labelledby="svc-title" data-testid="service-details" className="sheet-in max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          <div className={`relative flex items-center gap-4 bg-gradient-to-br ${s.tone} p-5 text-white`}>
            <span className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30"><Icon size={28} /></span>
            <div className="relative min-w-0">
              <h2 id="svc-title" className="text-lg font-bold leading-tight">{s.title}</h2>
              <p className="mt-0.5 text-sm text-white/85">{settings.shopName}</p>
            </div>
            <button type="button" onClick={close} aria-label="Close details" className="relative ml-auto rounded-full bg-white/15 p-2 transition hover:bg-white/25 active:scale-90"><X size={18} /></button>
          </div>
          <div className="space-y-5 p-5">
            <p className="text-sm leading-relaxed text-slate-600">{s.description}</p>
            <section aria-labelledby="svc-incl">
              <h3 id="svc-incl" className="mb-2 text-sm font-bold text-navy">What we offer</h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">{s.details.map((d) => <li key={d} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"><Check size={15} className="shrink-0 text-green-600" />{d}</li>)}</ul>
              {s.needsDevice && <p className="mt-2 text-xs text-slate-500">Tell us your phone model when you book so we can prepare.</p>}
            </section>
            <section aria-labelledby="svc-how">
              <h3 id="svc-how" className="mb-2 text-sm font-bold text-navy">How booking works</h3>
              <ol className="space-y-3">{STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span><div><p className="text-sm font-semibold text-navy">{t}</p><p className="text-sm text-slate-500">{d}</p></div></li>))}</ol>
            </section>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => onBook(s)} className="btn btn-primary w-full py-3"><CalendarCheck size={16} /> Book this service</button>
              {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-700 py-3 text-white hover:bg-green-800"><MessageCircle size={16} /> Ask on WhatsApp</a>
                : <button type="button" onClick={close} className="btn btn-outline w-full py-3">Close</button>}
            </div>
          </div>
        </div>
      )}
    </Overlay>
  )
}
