import { m } from 'framer-motion'
import { CalendarCheck, Check } from 'lucide-react'
import ImageBox from './ImageBox.jsx'
export default function ServiceCard({ service: s, onBook, compact }) {
  return (
    <m.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
      className="flex flex-col overflow-hidden rounded-xl bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lg">
      <ImageBox icon={s.icon} tone={s.tone} className="h-36" size={56} />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-bold text-navy">{s.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{s.description}</p>
        {!compact && (
          <ul className="mt-3 space-y-1 text-sm text-slate-600">
            {s.details.map((d) => <li key={d} className="flex items-center gap-2"><Check size={14} className="text-green-600" />{d}</li>)}
          </ul>
        )}
        <button onClick={() => onBook(s)} className="btn btn-primary mt-4 w-full"><CalendarCheck size={16} /> Book Now</button>
      </div>
    </m.div>
  )
}
