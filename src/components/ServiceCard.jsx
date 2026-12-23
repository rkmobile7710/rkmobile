import { Link } from 'react-router-dom'
import { m } from 'framer-motion'
import { CalendarCheck, Check, Info } from 'lucide-react'
import { getIcon } from '../lib/icons.js'

// `onBook(service)` is always required. `onDetails(service)` is optional: when given, a "Details" button opens the details sheet.
export default function ServiceCard({ service: s, onBook, onDetails, compact }) {
  const Icon = getIcon(s.icon)
  return (
    <m.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35 }} className="h-full" data-testid="service-card">
      <div className="hover-lift group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-100">
        <div className={`relative flex h-32 items-center justify-center overflow-hidden bg-gradient-to-br ${s.tone}`}>
          <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125" />
          <span className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-black/10" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 text-white shadow-lg ring-1 ring-white/30 backdrop-blur-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"><Icon size={32} strokeWidth={1.7} aria-hidden="true" /></span>
        </div>
        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-bold text-navy">{s.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.description}</p>
          {!compact && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${s.title}: what is included`}>
              {s.details.map((d) => <li key={d} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200"><Check size={12} className="text-green-600" />{d}</li>)}
            </ul>
          )}
          {s.id === 'wedding-cards' && <Link to="/cards" className="mt-3 text-sm font-semibold text-brand underline">View card samples</Link>}
          <div className={`mt-auto grid gap-2 pt-4 ${onDetails ? 'grid-cols-[1fr_auto]' : ''}`}>
            <button onClick={() => onBook(s)} className="btn btn-primary w-full"><CalendarCheck size={16} /> Book Now</button>
            {onDetails && <button onClick={() => onDetails(s)} aria-label={`Details: ${s.title}`} className="btn btn-outline" data-testid="service-details-btn"><Info size={16} /> Details</button>}
          </div>
        </div>
      </div>
    </m.div>
  )
}
