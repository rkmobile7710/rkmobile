import { lazy, memo, Suspense, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { m } from 'framer-motion'
import { Check, Eye, ShoppingCart } from 'lucide-react'
import ImageBox from './ImageBox.jsx'
import Stars from './Stars.jsx'
import WishButton from './WishButton.jsx'
import ProductBadges from './ProductBadges.jsx'
import StockStatus from './StockStatus.jsx'
import { useAddToCart } from '../hooks/useAddToCart.js'
import { formatPrice, discountPct } from '../lib/utils.js'

const loadQuickView = () => import('./QuickView.jsx')
const QuickView = lazy(loadQuickView)

// `layout="list"` is the horizontal row used by the listing page's list view; the default is the grid card.
function ProductCard({ product: p, layout = 'grid' }) {
  const row = layout === 'list'
  const { add, done } = useAddToCart(p)
  const [quick, setQuick] = useState(false)
  const [peek, setPeek] = useState(false)          // second photo is only requested once the card is hovered / focused
  const [peekReady, setPeekReady] = useState(false)
  const quickBtn = useRef(null)
  const off = discountPct(p.price, p.mrp)
  const out = p.stock <= 0
  const second = p.images[1]?.url
  const to = `/products/${p.id}`
  const closeQuick = () => { setQuick(false); requestAnimationFrame(() => quickBtn.current?.focus()) }

  return (
    <m.article initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="h-full" data-testid="product-card">
      {/* the lift sits on an inner element: framer leaves an inline transform on the animated article, which would block a CSS hover transform */}
      <div className={`group flex h-full rounded-2xl bg-white p-2.5 shadow-card ring-1 ring-slate-100 transition duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-brand/20 ${row ? 'gap-3 sm:gap-4' : 'flex-col'}`}
        onMouseEnter={() => second && setPeek(true)} onFocus={() => second && setPeek(true)}>
        <div className={`relative ${row ? 'w-32 shrink-0 self-start sm:w-48' : ''}`}>
          <Link to={to} aria-label={p.name} tabIndex={-1} className="block">
            <div className="relative aspect-square overflow-hidden rounded-xl ring-1 ring-slate-100">
              <ImageBox src={p.images[0]?.url} alt={p.name} icon={p.icon} tone={p.tone} fit="contain"
                className={`h-full w-full transition duration-500 ease-out ${second ? '' : 'group-hover:scale-110'} ${out ? 'opacity-60 grayscale' : ''}`} />
              {second && peek && (
                <img src={second} alt="" loading="lazy" decoding="async" onLoad={() => setPeekReady(true)} aria-hidden="true"
                  className={`absolute inset-0 h-full w-full bg-white object-contain p-2 opacity-0 transition-opacity duration-500 ${peekReady ? '[@media(hover:hover)]:group-hover:opacity-100' : ''}`} />
              )}
              {out && <span className="absolute inset-x-0 bottom-0 bg-navy/80 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white">Out of stock</span>}
            </div>
          </Link>
          <ProductBadges product={p} max={2} className="pointer-events-none absolute left-2 top-2 max-w-[65%] flex-col items-start" />
          <div className="absolute right-2 top-2 flex flex-col gap-2">
            <WishButton id={p.id} name={p.name} />
            <button ref={quickBtn} type="button" onClick={() => setQuick(true)} onMouseEnter={loadQuickView} onFocus={loadQuickView} aria-label={`Quick view ${p.name}`} title="Quick view" data-testid="card-quick"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-md ring-1 ring-black/5 transition duration-200 hover:scale-110 hover:text-brand active:scale-90 md:[@media(hover:hover)]:translate-x-1 md:[@media(hover:hover)]:opacity-0 md:[@media(hover:hover)]:group-hover:translate-x-0 md:[@media(hover:hover)]:group-hover:opacity-100 focus-visible:!translate-x-0 focus-visible:!opacity-100">
              <Eye size={17} />
            </button>
          </div>
        </div>

        <div className={`flex min-w-0 flex-1 flex-col px-1 ${row ? 'pt-1 sm:pt-2' : 'pt-3'}`}>
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-brand">{p.categoryName || p.brand || '\u00A0'}</p>
          <Link to={to} className={`mt-0.5 line-clamp-2 font-semibold leading-snug text-navy transition-colors hover:text-brand ${row ? 'text-sm sm:text-base' : 'min-h-[2.5rem] text-sm'}`}>{p.name}</Link>
          <div className="mt-1.5 flex h-5 items-center gap-1.5 text-xs text-slate-500">
            {p.reviews > 0 ? <><Stars rating={p.rating} size={13} /><span className="font-semibold text-slate-700">{p.rating.toFixed(1)}</span><span>({p.reviews})</span></> : <span className="text-slate-500">No reviews yet</span>}
          </div>
          <div className="mt-1.5 flex items-baseline gap-x-2">
            <span className="text-lg font-extrabold text-navy">{formatPrice(p.price)}</span>
            {off > 0 && <span className="text-xs text-slate-500 line-through">{formatPrice(p.mrp)}</span>}
          </div>
          <div className="mt-1 flex min-h-[1.5rem] flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <StockStatus stock={p.stock} />
            {off > 0 && <span className="shrink-0 rounded-md bg-green-50 px-1.5 py-0.5 text-[11px] font-bold text-green-700" data-testid="card-off">{off}% off</span>}
          </div>
          <div className={`mt-auto pt-3 ${row ? 'sm:max-w-[220px]' : ''}`}>
            <button type="button" disabled={out} data-testid="card-add" onClick={() => add(1)} aria-label={`Add to Cart: ${p.name}`}
              className={`btn w-full whitespace-nowrap !px-2 sm:!px-4 ${done ? '!bg-green-700 !text-white' : 'btn-accent'} ${out ? '!bg-slate-200 !text-slate-500' : ''}`}>
              {out ? 'Out of Stock' : done ? <><Check size={16} /> Added</> : <><ShoppingCart size={16} /> Add to Cart</>}
            </button>
          </div>
        </div>
      </div>
      {quick && <Suspense fallback={null}><QuickView product={p} onClose={closeQuick} /></Suspense>}
    </m.article>
  )
}

export default memo(ProductCard)
