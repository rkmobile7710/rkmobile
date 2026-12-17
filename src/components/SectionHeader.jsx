import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
// `icon` is optional so existing callers (e.g. Related Products) look the same, just a little cleaner.
export default function SectionHeader({ title, subtitle, to, linkText = 'View all', icon: Icon, light = false }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        {Icon ? <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${light ? 'bg-white/10 text-accent' : 'bg-brand/10 text-brand'}`}><Icon size={20} /></span> : <span className="hidden h-7 w-1 rounded-full bg-accent sm:block" aria-hidden="true" />}
        <div>
          <h2 className={`text-xl font-bold sm:text-2xl ${light ? 'text-white' : 'text-navy'}`}>{title}</h2>
          {subtitle && <p className={`mt-0.5 text-sm ${light ? 'text-white/70' : 'text-slate-500'}`}>{subtitle}</p>}
        </div>
      </div>
      {to && (
        <Link to={to} className={`group inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold transition ${light ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-brand/10 text-blue-700 hover:bg-brand hover:text-white'}`}>
          {linkText} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  )
}
