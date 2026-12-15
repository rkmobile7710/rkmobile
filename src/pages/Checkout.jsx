import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, Store, Truck, MessageCircle, CreditCard, AlertTriangle, User } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { PriceBreakdown } from '../components/CartDrawer.jsx'
import ImageBox from '../components/ImageBox.jsx'
import { EmptyState } from '../components/States.jsx'
import { INDIAN_STATES } from '../lib/constants.js'
import { toOrderItems } from '../lib/cart.js'
import { validateCheckout } from '../lib/validation.js'
import { formatPrice } from '../lib/utils.js'
import { friendlyError } from '../lib/errors.js'
import { placeOrder } from '../services/orders.js'
import { PAYMENT_METHODS, getMethod } from '../services/payments.js'

const ICONS = { cod: Truck, shop_pickup: Store, whatsapp: MessageCircle, online: CreditCard }
const digits = (v, n) => v.replace(/\D/g, '').slice(0, n)

const Err = ({ id, text }) => (text ? <p id={id} role="alert" className="mt-1 text-xs text-red-600">{text}</p> : null)
import { useSeo } from '../hooks/useSeo.js'

export default function Checkout() {
  const { lines, totals, clearCart, cartReady, notify, setCartOpen, refetchCart } = useShop()
  const { user, profile } = useAuth()
  const { settings } = useSettings()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [f, setF] = useState({ name: '', phone: '', address: '', city: '', state: '', pincode: '', notes: '' })
  const [method, setMethod] = useState('')
  const [err, setErr] = useState({})
  useEffect(() => { refetchCart() }, []) // eslint-disable-line react-hooks/exhaustive-deps  (always check price & stock again on this page)
  const [formErr, setFormErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, clean) => (e) => setF((x) => ({ ...x, [k]: clean ? clean(e.target.value) : e.target.value }))

  useSeo({ title: 'Checkout', noindex: true })
  // prefill once from the profile, without overwriting what the customer already typed
  useEffect(() => {
    if (profile) setF((x) => ({ ...x, name: x.name || profile.full_name || '', phone: x.phone || profile.phone || '' }))
  }, [profile])

  const methods = useMemo(() => PAYMENT_METHODS.filter((m) => m.id !== 'online'), [])
  const enabled = (m) => m.enabled(settings)
  useEffect(() => {
    // pick the first usable method; also recover if the admin switched the chosen one off meanwhile
    if (!method || !enabled(getMethod(method))) setMethod(methods.find(enabled)?.id || '')
  }, [settings, method]) // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = method ? getMethod(method) : null
  const needsAddress = chosen ? chosen.needsAddress : true

  if (!cartReady) return <div className="container-x py-10"><div className="h-64 animate-pulse rounded-2xl bg-slate-200" /></div>
  if (!lines.length) return (
    <div className="container-x py-12"><EmptyState title="Your cart is empty" text="Add products to your cart before checking out."
      action={<Link to="/products" className="btn btn-primary">Browse products</Link>} /></div>
  )

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setFormErr('')
    const er = validateCheckout(f, needsAddress)
    if (!chosen || !enabled(chosen)) er.method = 'Choose a payment option'
    setErr(er)
    if (Object.keys(er).length) { document.querySelector('[aria-invalid="true"]')?.focus(); return }
    if (totals.hasProblems || !totals.count) return setFormErr('Some items in your cart are out of stock. Please remove them first.')
    setBusy(true)
    try {
      const items = toOrderItems(lines)
      const res = await placeOrder({ items, name: f.name.trim(), phone: f.phone, method, address: f.address.trim(), city: f.city.trim(), state: f.state, pincode: f.pincode, notes: f.notes.trim() })
      const snapshot = {
        id: res.id, number: res.number, name: f.name.trim(), phone: f.phone, paymentMethod: method,
        ...(needsAddress ? { address: f.address.trim(), city: f.city.trim(), state: f.state, pincode: f.pincode } : {}),
        notes: f.notes.trim(), items: lines.filter((l) => l.inStock).map((l) => ({ name: l.p.name, qty: l.qty, price: l.p.price })),
        subtotal: res.subtotal, discount: res.discount, total: res.total, loggedIn: !!user,
      }
      try { sessionStorage.setItem('rk_last_order', JSON.stringify(snapshot)) } catch {}
      nav('/order-success', { replace: true, state: snapshot })
      clearCart()
      qc.invalidateQueries({ queryKey: ['my-orders'] })
    } catch (ex) {
      setFormErr(friendlyError(ex))
      qc.invalidateQueries({ queryKey: ['cart-products'] })       // stock may have changed: refresh the cart view
      notify('Your order was NOT placed')
    } finally { setBusy(false) }
  }

  const fld = (k, label, props = {}) => (
    <div className={props.wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={`co-${k}`} className="mb-1 block text-sm font-medium">{label}</label>
      {props.area
        ? <textarea id={`co-${k}`} rows={2} maxLength={props.max} className="input" value={f[k]} onChange={set(k)} aria-invalid={!!err[k]} aria-describedby={err[k] ? `co-${k}-e` : undefined} autoComplete={props.ac} />
        : <input id={`co-${k}`} className="input" value={f[k]} onChange={set(k, props.clean)} maxLength={props.max} inputMode={props.mode} autoComplete={props.ac} aria-invalid={!!err[k]} aria-describedby={err[k] ? `co-${k}-e` : undefined} />}
      <Err id={`co-${k}-e`} text={err[k]} />
    </div>
  )

  return (
    <div className="container-x py-6">
      <h1 className="h1">Checkout</h1>
      {!user && (
        <p className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          <User size={16} /> Checking out as guest. <Link className="font-semibold text-brand underline" to="/login?next=/checkout">Log in</Link> to see this order later in My Orders.
        </p>
      )}
      <form onSubmit={submit} noValidate className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="mb-4 font-bold text-navy">1. Your details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {fld('name', 'Full name *', { max: 100, ac: 'name' })}
              {fld('phone', 'Mobile number *', { max: 10, mode: 'numeric', ac: 'tel-national', clean: (v) => digits(v, 10) })}
            </div>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="mb-4 font-bold text-navy">2. Payment option</h2>
            <div role="radiogroup" aria-label="Payment option" className="space-y-2">
              {methods.map((m) => {
                const Icon = ICONS[m.id], on = enabled(m)
                return (
                  <label key={m.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${method === m.id ? 'border-brand bg-blue-50' : 'border-slate-200'} ${on ? '' : 'cursor-not-allowed opacity-50'}`}>
                    <input type="radio" name="pay" value={m.id} disabled={!on} checked={method === m.id} onChange={() => { setMethod(m.id); setErr((x) => ({ ...x, method: '' })) }} className="mt-1" />
                    <Icon size={20} className="mt-0.5 shrink-0 text-brand" />
                    <span><span className="block text-sm font-semibold text-navy">{m.label}</span>
                      <span className="block text-xs text-slate-500">{on ? m.help : m.disabledReason}</span></span>
                  </label>)
              })}
            </div>
            <Err text={err.method} />
          </section>

          {needsAddress ? (
            <section className="rounded-2xl bg-white p-5 shadow-card">
              <h2 className="mb-4 font-bold text-navy">3. Delivery address</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {fld('address', 'Address *', { wide: true, area: true, max: 500, ac: 'street-address' })}
                {fld('city', 'City *', { max: 80, ac: 'address-level2' })}
                <div>
                  <label htmlFor="co-state" className="mb-1 block text-sm font-medium">State *</label>
                  <select id="co-state" className="input" value={f.state} onChange={set('state')} aria-invalid={!!err.state} autoComplete="address-level1">
                    <option value="">Select state</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <Err text={err.state} />
                </div>
                {fld('pincode', 'PIN code *', { max: 6, mode: 'numeric', ac: 'postal-code', clean: (v) => digits(v, 6) })}
              </div>
            </section>
          ) : (
            <section className="rounded-2xl bg-teal-50 p-5 text-sm text-teal-900"><Store className="mb-1" size={20} />
              <p className="font-semibold">Pick up from {settings.shopName}</p><p>{settings.address}</p><p className="text-teal-700">{settings.hours}</p>
              <p className="mt-2 text-xs">We will keep your items ready and let you know when the order is confirmed.</p></section>
          )}

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="mb-3 font-bold text-navy">{needsAddress ? '4' : '3'}. Order notes <span className="text-sm font-normal text-slate-400">(optional)</span></h2>
            <textarea id="co-notes" aria-label="Order notes" rows={2} maxLength={500} className="input" placeholder="Any instruction for the shop or delivery" value={f.notes} onChange={set('notes')} />
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="font-bold text-navy">Order summary</h2>
          <ul className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {lines.map(({ p, qty, inStock }) => (
              <li key={p.id} className="flex gap-3 text-sm">
                <ImageBox src={p.images[0]?.url} alt="" icon={p.icon} tone={p.tone} className="h-12 w-12 shrink-0 rounded-md" size={20} />
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-slate-500">{inStock ? `Qty ${qty}` : <span className="font-semibold text-red-600">Out of stock</span>}</p></div>
                <span className="font-semibold">{inStock ? formatPrice(p.price * qty) : '-'}</span>
              </li>))}
          </ul>
          <PriceBreakdown totals={totals} className="border-t pt-4" />
          {formErr && <p role="alert" data-testid="checkout-error" className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{formErr}</p>}
          {totals.hasProblems && <p className="text-xs text-red-600">Remove out-of-stock items from your <button type="button" className="font-semibold underline" onClick={() => setCartOpen(true)}>cart</button> to continue.</p>}
          <button data-testid="place-order" className="btn btn-primary w-full py-3" disabled={busy || totals.hasProblems || !chosen}>{busy ? 'Placing order…' : `Place order · ${formatPrice(totals.total)}`}</button>
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500"><ShieldCheck size={14} /> Prices and stock are verified by the shop's server when you place the order.</p>
        </aside>
      </form>
    </div>
  )
}
