import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
export default function SectionHeader({ title, subtitle, to, linkText = 'View all' }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-navy sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {to && (
        <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:underline">
          {linkText} <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}
