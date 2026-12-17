import { useEffect, useRef } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { X, Minus, Plus, Trash2, ShoppingBag, AlertTriangle, Heart, ArrowRight, Sparkles } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'
import { formatPrice, discountPct } from '../lib/utils.js'
import ImageBox from './ImageBox.jsx'

// Also used by the checkout page (same numbers, same wording).
export function PriceBreakdown({ totals, className = '' }) {
  return (
    <dl className={`space-y-1.5 text-sm ${className}`}>
      <div className="flex justify-between"><dt className="text-slate-600">Subtotal (MRP)</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
      <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>{totals.discount > 0 ? `-${formatPrice(totals.discount)}` : formatPrice(0)}</dd></div>
      <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="text-slate-500">Confirmed by shop</dd></div>
      <div className="flex justify-between border-t pt-2 text-base font-bold text-navy"><dt>Total</dt><dd><span key={totals.total} className="num-pop" data-testid="cart-total">{formatPrice(totals.total)}</span></dd></div>
    </dl>
  )
}

const short = (s, n = 30) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

function CartEmpty({ onClose, wishCount }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center" data-testid="cart-empty">
      <div className="relative">
        <span className="float-y flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-brand/10 to-blue-100 text-brand"><ShoppingBag size={44} strokeWidth={1.5} /></span>
        <Sparkles size={18} className="absolute -right-1 top-1 text-accent" aria-hidden="true" />
      </div>
      <h3 className="mt-5 text-lg font-bold text-navy">Your cart is empty</h3>
      <p className="mt-1 max-w-xs text-sm text-slate-500">Add some products to get started.</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <Link to="/products" onClick={onClose} className="btn btn-primary w-full py-3">Start shopping <ArrowRight size={16} /></Link>
        <Link to="/categories" onClick={onClose} className="btn btn-outline w-full">Browse categories</Link>
        {wishCount > 0 && <Link to="/wishlist" onClick={onClose} className="btn btn-outline w-full"><Heart size={16} className="text-red-500" /> View wishlist ({wishCount})</Link>}
      </div>
    </div>
  )
}

export default function CartDrawer() {
  const { cart, lines, totals, cartOpen, setCartOpen, setQty, removeFromCart, addToCart, toggleWish, wishlist, notify, cartReady, cartError, refetchCart } = useShop()
  const loading = !cartReady
  const nav = useNavigate()
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const closeBtn = useRef(null)
  const asideRef = useRef(null)
  useEffect(() => { setCartOpen(false) }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cartOpen && cart.length) refetchCart() }, [cartOpen]) // eslint-disable-line react-hooks/exhaustive-deps  (fresh price & stock whenever the cart opens)
  useEffect(() => {
    if (!cartOpen) return
    // keyboard + focus: Escape closes, Tab stays inside, the page behind does not scroll, focus returns to what opened the cart
    const opener = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => closeBtn.current?.focus(), 30)
    const h = (e) => {
      if (e.key === 'Escape') return setCartOpen(false)
      if (e.key !== 'Tab' || !asideRef.current) return
      const els = [...asideRef.current.querySelectorAll('a[href], button:not([disabled])')].filter((x) => x.offsetParent !== null)
      if (!els.length) return
      const first = els[0], last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', h)
    return () => { clearTimeout(t); window.removeEventListener('keydown', h); document.body.style.overflow = prevOverflow; if (opener && opener.isConnected) opener.focus?.() }
  }, [cartOpen, setCartOpen])

  const close = () => setCartOpen(false)
  const checkout = () => { setCartOpen(false); nav('/checkout') }

  // Removing a line can be undone from the toast (it re-adds through the normal addToCart rules).
  const remove = ({ p, qty, inStock }) => {
    removeFromCart(p.id)
    notify(`Removed ${short(p.name)} from cart`, inStock ? { type: 'info', action: { label: 'Undo', onClick: () => addToCart(p, qty) } } : 'info')
  }
  const toWishlist = ({ p }) => {
    if (!wishlist.includes(p.id)) toggleWish(p.id)
    removeFromCart(p.id)
    queueMicrotask(() => notify('Moved to wishlist', 'success'))
  }

  const ease = [0.22, 1, 0.36, 1]
  const dur = reduce ? 0 : 0.32
  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <m.div key="cart-bg" className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }} onClick={close} />
          <m.aside key="cart-panel" ref={asideRef} role="dialog" aria-modal="true" aria-label="Shopping cart" data-testid="cart-drawer"
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-slate-50 shadow-2xl"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', ease, duration: dur }}>
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5">
              <h2 className="flex items-center gap-2.5 font-bold text-navy">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand"><ShoppingBag size={19} /></span>
                Your Cart {cart.length > 0 && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{totals.count} item{totals.count === 1 ? '' : 's'}</span>}
              </h2>
              <button ref={closeBtn} onClick={close} aria-label="Close cart" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-navy active:scale-90"><X size={20} /></button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
              {cartError && !lines.length && cart.length > 0 ? <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load your cart. <button className="font-semibold underline" onClick={() => refetchCart()}>Try again</button></div>
                : loading && cart.length > 0 ? (
                  <div className="space-y-3" aria-busy="true" aria-label="Loading your cart">{Array.from({ length: Math.min(cart.length, 3) }).map((_, i) => <div key={i} className="flex animate-pulse gap-3 rounded-2xl bg-white p-3 shadow-card"><div className="h-20 w-20 rounded-xl bg-slate-200" /><div className="flex-1 space-y-2 pt-1"><div className="h-3 w-3/4 rounded bg-slate-200" /><div className="h-3 w-1/3 rounded bg-slate-200" /><div className="h-8 w-28 rounded bg-slate-200" /></div></div>)}</div>)
                : !lines.length ? <CartEmpty onClose={close} wishCount={wishlist.length} />
                : (
                  <ul className="m-0 list-none p-0">
                    <AnimatePresence initial={false}>
                      {lines.map((line) => {
                        const { p, qty, inStock, clamped, lowStock } = line
                        const off = discountPct(p.price, p.mrp)
                        return (
                          <m.li key={p.id} initial={reduce ? false : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0, height: 'auto', paddingBottom: 12 }}
                            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 70, height: 0, paddingBottom: 0 }} transition={{ duration: reduce ? 0 : 0.26, ease }} className="overflow-hidden px-0.5 pt-0.5">
                            <div data-testid="cart-line" className={`flex gap-3 rounded-2xl border bg-white p-3 shadow-card transition-shadow hover:shadow-md ${inStock ? 'border-slate-100' : 'border-red-200 bg-red-50/40'}`}>
                              <Link to={`/products/${p.id}`} aria-label={`View ${p.name}`} tabIndex={-1} className="shrink-0">
                                <ImageBox src={p.images[0]?.url} alt={p.name} icon={p.icon} tone={p.tone} fit="contain" className={`h-20 w-20 rounded-xl ring-1 ring-slate-100 ${inStock ? '' : 'opacity-60 grayscale'}`} size={28} />
                              </Link>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start gap-2">
                                  <Link to={`/products/${p.id}`} className="line-clamp-2 flex-1 text-sm font-semibold leading-snug text-navy hover:text-brand">{p.name}</Link>
                                  <button aria-label={`Remove ${p.name}`} title="Remove" onClick={() => remove(line)} className="-mr-1 -mt-1 shrink-0 rounded-full p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600 active:scale-90"><Trash2 size={16} /></button>
                                </div>
                                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm font-bold text-navy">
                                  <span key={qty} className="num-pop">{formatPrice(p.price * qty)}</span>
                                  <span className="text-xs font-normal text-slate-500">({formatPrice(p.price)} each)</span>
                                  {off > 0 && <span className="text-[11px] font-bold text-green-700">{off}% off</span>}
                                </p>
                                {!inStock && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-600"><AlertTriangle size={12} /> Out of stock: remove it to continue</p>}
                                {clamped && <p className="mt-1 text-xs font-medium text-orange-600">Quantity reduced to the {p.stock} available</p>}
                                {inStock && lowStock && !clamped && <p className="mt-1 text-xs font-medium text-orange-600">Only {p.stock} left</p>}
                                <div className="mt-2 flex items-center gap-2">
                                  {inStock && (
                                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50" role="group" aria-label={`Quantity of ${p.name}`}>
                                      <button aria-label={`Decrease quantity of ${p.name}`} title={qty <= 1 ? 'Remove' : 'Decrease'} onClick={() => (qty <= 1 ? remove(line) : setQty(p.id, qty - 1))}
                                        className="flex h-8 w-8 items-center justify-center rounded-l-lg text-slate-600 transition hover:bg-white hover:text-navy active:scale-90">{qty <= 1 ? <Trash2 size={13} /> : <Minus size={13} />}</button>
                                      <span className="w-7 select-none text-center text-sm font-bold text-navy" aria-live="polite" data-testid="cart-qty">{qty}</span>
                                      <button aria-label={`Increase quantity of ${p.name}`} disabled={qty >= p.stock} onClick={() => setQty(p.id, qty + 1)}
                                        className="flex h-8 w-8 items-center justify-center rounded-r-lg text-slate-600 transition hover:bg-white hover:text-navy active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent"><Plus size={13} /></button>
                                    </div>
                                  )}
                                  <button type="button" onClick={() => toWishlist(line)} data-testid="cart-save" className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-600 active:scale-95">
                                    <Heart size={13} /> Save for later
                                  </button>
                                </div>
                              </div>
                            </div>
                          </m.li>
                        )
                      })}
                    </AnimatePresence>
                  </ul>
                )}
            </div>

            {!!lines.length && (
              <div className="space-y-3 border-t border-slate-200 bg-white p-4 shadow-[0_-8px_24px_rgba(16,24,39,.06)]">
                <PriceBreakdown totals={totals} />
                {totals.discount > 0 && <p className="rounded-lg bg-green-50 py-1.5 text-center text-sm font-semibold text-green-700">You save {formatPrice(totals.discount)} on this order</p>}
                {totals.hasProblems && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{totals.problemCount} item(s) in your cart are out of stock. Remove them to continue.</p>}
                <button onClick={checkout} disabled={totals.hasProblems || totals.count === 0} className="btn btn-primary w-full py-3 text-base">Proceed to Checkout <ArrowRight size={18} /></button>
                <button onClick={close} className="btn btn-outline w-full">Continue shopping</button>
              </div>
            )}
          </m.aside>
        </>
      )}
    </AnimatePresence>
  )
}
