import { Link } from 'react-router-dom'
import ImageBox from './ImageBox.jsx'
export default function CategoryTile({ cat }) {
  return (
    <Link to={`/products?category=${cat.slug}`} className="card-lift group flex flex-col items-center gap-2.5 rounded-2xl border border-slate-100 bg-white p-3 text-center shadow-card hover:border-brand/30">
      <ImageBox src={cat.image?.url} alt={cat.name} icon={cat.icon} tone={cat.tone} className="h-16 w-16 rounded-full ring-4 ring-slate-50 transition duration-300 group-hover:scale-110 group-hover:ring-brand/10 sm:h-[4.5rem] sm:w-[4.5rem]" size={28} />
      <span className="line-clamp-2 text-xs font-semibold text-navy transition-colors group-hover:text-brand sm:text-sm">{cat.name}</span>
    </Link>
  )
}
