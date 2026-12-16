import { Flame, Hourglass, Sparkles } from 'lucide-react'
import { productBadges } from '../lib/utils.js'

const STYLE = {
  bestseller: { cls: 'bg-accent text-navy', Icon: Flame },
  new: { cls: 'bg-brand text-white', Icon: Sparkles },
  limited: { cls: 'bg-red-600 text-white', Icon: Hourglass },
}
// Bestseller / New Arrival / Limited Stock, derived from real product data (see productBadges). `max` caps how many show.
export default function ProductBadges({ product, max = 2, className = '' }) {
  const list = productBadges(product).slice(0, max)
  if (!list.length) return null
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {list.map(({ key, label }) => {
        const { cls, Icon } = STYLE[key]
        return <span key={key} data-testid={`badge-${key}`} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold shadow-sm ${cls}`}><Icon size={11} aria-hidden="true" />{label}</span>
      })}
    </div>
  )
}
