import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ShoppingCart, X } from 'lucide-react'
import Overlay from './Overlay.jsx'
import ImageBox from './ImageBox.jsx'
import Stars from './Stars.jsx'
import WishButton from './WishButton.jsx'
import QtyStepper from './QtyStepper.jsx'
import StockStatus from './StockStatus.jsx'
import ProductBadges from './ProductBadges.jsx'
import { useProduct } from '../hooks/useCatalog.js'
import { useAddToCart } from '../hooks/useAddToCart.js'
import { useShop } from '../context/ShopContext.jsx'
import { formatPrice, discountPct, savingsAmount } from '../lib/utils.js'

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Quick view: opens from a product card. The card only carries list data, so the description and the full photo set
// are loaded with the same query the product page uses (cached, so "View Details" afterwards is instant).
export default function QuickView({ product, onClose }) {
  const { data: full, isLoading } = useProduct(product.id)
  const p = full || product
  const { setCartOpen } = useShop()
  const { add, done, inCart } = useAddToCart(p)
  const [qty, setQty] = useState(1)
  const [view, setView] = useState(0)
  const box = useRef(null)
  const closeBtn = useRef(null)

  useEffect(() => { closeBtn.current?.focus() }, [])
  useEffect(() => { if (p.stock > 0 && qty > p.stock) setQty(p.stock) }, [p.stock, qty])

  // keep Tab inside the dialog
  const trap = (e) => {
    if (e.key !== 'Tab' || !box.current) return
    const els = [...box.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null)
    if (!els.length) return
    const first = els[0], last = els[els.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  const off = discountPct(p.price, p.mrp), save = savingsAmount(p.price, p.mrp), out = p.stock <= 0
  const imgs = p.images
  const cur = imgs[Math.min(view, imgs.length - 1)]
  const desc = (p.description || '').replace(/\s+/g, ' ').trim()
  const short = desc.length > 200 ? desc.slice(0, 197).replace(/\s+\S*$/, '') + '…' : desc
  const to = `/products/${p.id}`
  const openCart = () => { onClose(); setCartOpen(true) }

  return (
    <Overlay onClose={onClose}>
      {(close) => (
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="qv-title" onKeyDown={trap} data-testid="quick-view"
        className="sheet-in relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl md:grid md:grid-cols-2">
        <button ref={closeBtn} type="button" onClick={close} aria-label="Close quick view" className="absolute right-3 top-3 z-10 rounded-full bg-white/95 p-2 text-slate-600 shadow-md ring-1 ring-black/5 transition hover:text-navy active:scale-90"><X size={18} /></button>

        <div className="bg-slate-50 p-4 md:p-5">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl ring-1 ring-slate-100 md:aspect-square">
            <ImageBox src={cur?.url} alt={p.name} icon={p.icon} tone={p.tone} size={72} fit="contain" eager className={`h-full w-full ${out ? 'opacity-60 grayscale' : ''}`} />
            <ProductBadges product={p} max={2} className="pointer-events-none absolute left-3 top-3 flex-col items-start" />
            <WishButton id={p.id} name={p.name} className="absolute bottom-3 right-3" />
          </div>
          {imgs.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Product images">
              {imgs.map((im, i) => (
                <button key={im.id} type="button" onClick={() => setView(i)} aria-label={`Show image ${i + 1}`} aria-current={view === i}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition ${view === i ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  <img src={im.url} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
                </button>))}
            </div>
          )}
        </div>

        <div className="flex flex-col p-5 pt-4 md:p-6 md:pt-8">
          <p className="pr-10 text-[11px] font-semibold uppercase tracking-wider text-brand">{[p.categoryName, p.brand].filter(Boolean).join(' · ') || 'Product'}</p>
          <h2 id="qv-title" className="mt-1 text-xl font-bold leading-snug text-navy">{p.name}</h2>
          <div className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
            {p.reviews > 0 ? <><Stars rating={p.rating} size={15} /><span className="font-semibold text-slate-700">{p.rating.toFixed(1)}</span><span>({p.reviews} review{p.reviews === 1 ? '' : 's'})</span></> : <span className="text-slate-500">No reviews yet</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-extrabold text-navy" data-testid="qv-price">{formatPrice(p.price)}</span>
            {off > 0 && <><span className="text-slate-500 line-through">{formatPrice(p.mrp)}</span><span className="rounded-md bg-green-50 px-2 py-0.5 text-sm font-bold text-green-700">{off}% off</span></>}
          </div>
          {save > 0 && <p className="mt-1 text-sm font-medium text-green-700">You save {formatPrice(save)}</p>}
          <StockStatus stock={p.stock} className="mt-3 !text-sm" />

          {isLoading ? <div className="mt-3 space-y-2" aria-hidden="true"><div className="h-3 w-full animate-pulse rounded bg-slate-200" /><div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" /></div>
            : short && <p className="mt-3 text-sm leading-relaxed text-slate-600" data-testid="qv-desc">{short}</p>}

          {!out && (
            <div className="mt-4 flex items-center gap-3">
              <span className="text-sm font-medium text-slate-700">Quantity</span>
              <QtyStepper value={qty} max={p.stock} onChange={setQty} />
              {inCart > 0 && <span className="text-xs text-slate-500">{inCart} in cart</span>}
            </div>
          )}

          <div className="mt-5 grid gap-2.5 sm:grid-cols-2 md:mt-auto md:pt-5">
            <button type="button" disabled={out} onClick={() => add(qty)} data-testid="qv-add"
              className={`btn py-3 ${done ? '!bg-green-700 !text-white' : 'btn-accent'} ${out ? '!bg-slate-200 !text-slate-500' : ''}`}>
              {out ? 'Out of Stock' : done ? <><Check size={17} /> Added to Cart</> : <><ShoppingCart size={17} /> Add to Cart</>}
            </button>
            <Link to={to} onClick={onClose} data-testid="qv-details" className="btn btn-outline py-3">View Details</Link>
          </div>
          {done && <button type="button" onClick={openCart} className="mt-3 self-start text-sm font-semibold text-brand underline-offset-2 hover:underline" data-testid="qv-view-cart">View cart →</button>}
        </div>
      </div>
      )}
    </Overlay>
  )
}
