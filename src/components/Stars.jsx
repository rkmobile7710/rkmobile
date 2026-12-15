import { Star } from 'lucide-react'
export default function Stars({ rating, size = 14 }) {
  return (
    <span className="inline-flex" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(rating) ? 'fill-accent text-accent' : 'text-slate-300'} />
      ))}
    </span>
  )
}
