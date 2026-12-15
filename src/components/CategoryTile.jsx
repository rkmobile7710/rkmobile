import { Link } from 'react-router-dom'
import ImageBox from './ImageBox.jsx'
export default function CategoryTile({ cat }) {
  return (
    <Link to={`/products?category=${cat.slug}`} className="group flex flex-col items-center gap-2 rounded-xl bg-white p-3 text-center shadow-card transition hover:-translate-y-1 hover:shadow-lg">
      <ImageBox src={cat.image?.url} alt={cat.name} icon={cat.icon} tone={cat.tone} className="h-16 w-16 rounded-full transition group-hover:scale-105" size={28} />
      <span className="text-xs font-semibold text-navy sm:text-sm">{cat.name}</span>
    </Link>
  )
}
