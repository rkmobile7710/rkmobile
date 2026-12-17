import { memo } from 'react'
import { Link } from 'react-router-dom'
import { m, useReducedMotion } from 'framer-motion'
import { ShoppingCart, X, MessageCircle } from 'lucide-react'
import ImageBox from './ImageBox.jsx'
import Stars from './Stars.jsx'
import ProductBadges from './ProductBadges.jsx'
import StockStatus from './StockStatus.jsx'
import { formatPrice, discountPct } from '../lib/utils.js'

// One saved product. All actions are passed in by the page, which owns the cart / wishlist logic.
function WishlistCard({ product: p, inCart = 0, onRemove, onMove, waHref }) {
  const reduce = useReducedMotion()
  const off = discountPct(p.price, p.mrp)
  const out = p.stock <= 0
  const allInCart = !out && inCart >= p.stock
  const to = `/products/${p.id}`
  return (
    <m.li initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -8 }} transition={{ duration: 0.22 }} className="h-full" data-testid="wish-card">
      <div className="group hover-lift flex h-full flex-col rounded-2xl bg-white p-2.5 shadow-card ring-1 ring-slate-100">
        <div className="relative">
          <Link to={to} aria-label={p.name} tabIndex={-1} className="block">
            <div className="relative aspect-square overflow-hidden rounded-xl ring-1 ring-slate-100">
              <ImageBox src={p.images[0]?.url} alt={p.name} icon={p.icon} tone={p.tone} fit="contain" className={`h-full w-full transition duration-500 ease-out group-hover:scale-105 ${out ? 'opacity-60 grayscale' : ''}`} />
              {out && <span className="absolute inset-x-0 bottom-0 bg-navy/80 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white">Out of stock</span>}
            </div>
          </Link>
          <ProductBadges product={p} max={2} className="pointer-events-none absolute left-2 top-2 max-w-[65%] flex-col items-start" />
          <button type="button" onClick={() => onRemove(p)} aria-label={`Remove ${p.name} from wishlist`} title="Remove from wishlist" data-testid="wish-remove"
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-500 shadow-md ring-1 ring-black/5 transition duration-200 hover:scale-110 hover:bg-red-50 hover:text-red-600 active:scale-90"><X size={17} /></button>
        </div>
        <div className="flex min-w-0 flex-1 flex-col px-1 pt-3">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-brand">{p.categoryName || p.brand || '\u00A0'}</p>
          <Link to={to} className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-navy transition-colors hover:text-brand">{p.name}</Link>
          <div className="mt-1.5 flex h-5 items-center gap-1.5 text-xs text-slate-500">
            {p.reviews > 0 ? <><Stars rating={p.rating} size={13} /><span className="font-semibold text-slate-700">{p.rating.toFixed(1)}</span><span>({p.reviews})</span></> : <span className="text-slate-500">No reviews yet</span>}
          </div>
          <div className="mt-1.5 flex items-baseline gap-x-2">
            <span className="text-lg font-extrabold text-navy">{formatPrice(p.price)}</span>
            {off > 0 && <><span className="text-xs text-slate-500 line-through">{formatPrice(p.mrp)}</span><span className="rounded-md bg-green-50 px-1.5 py-0.5 text-[11px] font-bold text-green-700">{off}% off</span></>}
          </div>
          <div className="mt-1 min-h-[1.5rem]"><StockStatus stock={p.stock} /></div>
          <div className="mt-auto space-y-2 pt-3">
            {out ? (
              waHref
                ? <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-700 text-white hover:bg-green-800"><MessageCircle size={16} /> Ask on WhatsApp</a>
                : <button type="button" disabled className="btn w-full !bg-slate-200 !text-slate-500">Out of Stock</button>
            ) : (
              <button type="button" data-testid="wish-move" onClick={() => onMove(p)} className="btn btn-accent w-full">
                <ShoppingCart size={16} /> {allInCart ? 'Already in cart' : 'Move to Cart'}
              </button>
            )}
          </div>
        </div>
      </div>
    </m.li>
  )
}
export default memo(WishlistCard)
