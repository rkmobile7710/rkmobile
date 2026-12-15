import { memo } from 'react'
import { Link } from 'react-router-dom'
import { m } from 'framer-motion'
import { Heart, ShoppingCart } from 'lucide-react'
import ImageBox from './ImageBox.jsx'
import Stars from './Stars.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { formatPrice, discountPct, stockInfo } from '../lib/utils.js'

function ProductCard({ product: p }) {
  const { addToCart, toggleWish, wishlist } = useShop()
  const off = discountPct(p.price, p.mrp)
  const stock = stockInfo(p.stock)
  const liked = wishlist.includes(p.id)
  return (
    <m.article initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
      className="group flex flex-col rounded-xl bg-white p-3 shadow-card transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative">
        <Link to={`/products/${p.id}`} aria-label={p.name} tabIndex={-1}>
          <ImageBox src={p.images[0]?.url} alt={p.name} icon={p.icon} tone={p.tone} className="aspect-square rounded-lg transition group-hover:scale-[1.02]" />
        </Link>
        {p.stock <= 0 && <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/65 py-1 text-center text-xs font-bold uppercase tracking-wide text-white">Out of stock</span>}
        {off > 0 && p.stock > 0 && <span className="absolute left-2 top-2 rounded bg-green-600 px-1.5 py-0.5 text-xs font-bold text-white">{off}% OFF</span>}
        <button onClick={() => toggleWish(p.id)} aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white">
          <Heart size={18} className={liked ? 'fill-red-500 text-red-500' : 'text-slate-500'} />
        </button>
      </div>
      <Link to={`/products/${p.id}`} className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-navy hover:text-brand">{p.name}</Link>
      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
        {p.reviews > 0 ? <><Stars rating={p.rating} size={13} /> <span>{p.rating.toFixed(1)} ({p.reviews})</span></> : <span>No reviews yet</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
        <span className="text-lg font-bold text-navy">{formatPrice(p.price)}</span>
        {off > 0 && <span className="text-xs text-slate-400 line-through">{formatPrice(p.mrp)}</span>}
      </div>
      <p className={`text-xs font-medium ${stock.cls}`}>{stock.label}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/products/${p.id}`} className="btn btn-outline !px-2">Details</Link>
        <button disabled={p.stock <= 0} data-testid="card-add" onClick={() => addToCart(p)} className="btn btn-accent !px-2">
          <ShoppingCart size={15} /> Add
        </button>
      </div>
    </m.article>
  )
}

export default memo(ProductCard)
