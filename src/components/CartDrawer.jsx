import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { AnimatePresence, m } from 'framer-motion'
import { X, Minus, Plus, Trash2, ShoppingBag, AlertTriangle } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'
import { formatPrice } from '../lib/utils.js'
import ImageBox from './ImageBox.jsx'
import { EmptyState } from './States.jsx'

export function PriceBreakdown({ totals, className = '' }) {
  return (
    <dl className={`space-y-1.5 text-sm ${className}`}>
      <div className="flex justify-between"><dt className="text-slate-600">Subtotal (MRP)</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
      <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>{totals.discount > 0 ? `-${formatPrice(totals.discount)}` : formatPrice(0)}</dd></div>
      <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="text-slate-500">Confirmed by shop</dd></div>
      <div className="flex justify-between border-t pt-2 text-base font-bold text-navy"><dt>Total</dt><dd>{formatPrice(totals.total)}</dd></div>
    </dl>
  )
}

export default function CartDrawer() {
  const { cart, lines, totals, cartOpen, setCartOpen, setQty, removeFromCart, cartReady, cartError, refetchCart } = useShop()
  const loading = !cartReady
  const nav = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => { setCartOpen(false) }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cartOpen && cart.length) refetchCart() }, [cartOpen]) // eslint-disable-line react-hooks/exhaustive-deps  (fresh price & stock whenever the cart opens)
  useEffect(() => {
    if (!cartOpen) return
    const h = (e) => e.key === 'Escape' && setCartOpen(false)
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [cartOpen, setCartOpen])

  const checkout = () => { setCartOpen(false); nav('/checkout') }
  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <m.div className="fixed inset-0 z-50 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} />
          <m.aside role="dialog" aria-modal="true" className="fixed right-0 top-0 z-50 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.25 }} aria-label="Shopping cart">
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="flex items-center gap-2 font-bold text-navy"><ShoppingBag size={20} /> Your Cart {cart.length > 0 && <span className="text-sm font-normal text-slate-500">({totals.count} item{totals.count === 1 ? '' : 's'})</span>}</h2>
              <button onClick={() => setCartOpen(false)} aria-label="Close cart" className="rounded p-1 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {cartError && !lines.length && cart.length > 0 ? <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Could not load your cart. <button className="font-semibold underline" onClick={() => refetchCart()}>Try again</button></div>
                : loading && cart.length > 0 ? <p className="text-sm text-slate-500">Loading your cart…</p>
                : !lines.length ? <EmptyState title="Your cart is empty" text="Add some products to get started." />
                : lines.map(({ p, qty, inStock, clamped, lowStock }) => (
                <div key={p.id} data-testid="cart-line" className={`flex gap-3 rounded-lg border p-2 ${inStock ? '' : 'border-red-200 bg-red-50/40'}`}>
                  <ImageBox src={p.images[0]?.url} alt={p.name} icon={p.icon} tone={p.tone} className="h-16 w-16 shrink-0 rounded-md" size={26} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <p className="text-sm font-bold text-navy">{formatPrice(p.price * qty)} <span className="text-xs font-normal text-slate-400">({formatPrice(p.price)} each)</span></p>
                    {!inStock && <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-red-600"><AlertTriangle size={12} /> Out of stock: remove it to continue</p>}
                    {clamped && <p className="mt-0.5 text-xs font-medium text-orange-600">Quantity reduced to the {p.stock} available</p>}
                    {inStock && lowStock && !clamped && <p className="mt-0.5 text-xs font-medium text-orange-600">Only {p.stock} left</p>}
                    <div className="mt-1 flex items-center gap-2">
                      {inStock && <>
                        <button aria-label={`Decrease quantity of ${p.name}`} onClick={() => setQty(p.id, qty - 1)} className="rounded border p-1"><Minus size={12} /></button>
                        <span className="w-5 text-center text-sm" aria-live="polite">{qty}</span>
                        <button aria-label={`Increase quantity of ${p.name}`} disabled={qty >= p.stock} onClick={() => setQty(p.id, qty + 1)} className="rounded border p-1 disabled:opacity-40"><Plus size={12} /></button>
                      </>}
                      <button aria-label={`Remove ${p.name}`} onClick={() => removeFromCart(p.id)} className="ml-auto text-red-500"><Trash2 size={16} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {!!lines.length && (
              <div className="space-y-3 border-t p-4">
                <PriceBreakdown totals={totals} />
                {totals.discount > 0 && <p className="text-center text-sm font-medium text-green-600">You save {formatPrice(totals.discount)} on this order</p>}
                {totals.hasProblems && <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-700">{totals.problemCount} item(s) in your cart are out of stock. Remove them to continue.</p>}
                <button onClick={checkout} disabled={totals.hasProblems || totals.count === 0} className="btn btn-primary w-full">Proceed to Checkout</button>
              </div>
            )}
          </m.aside>
        </>
      )}
    </AnimatePresence>
  )
}
