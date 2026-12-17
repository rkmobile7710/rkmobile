import { useEffect, useMemo } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { CheckCircle2, MessageCircle, Copy, Store } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { formatPrice } from '../lib/utils.js'
import { PAYMENT_LABEL } from '../lib/constants.js'
import { nextStepAfterOrder } from '../services/payments.js'

function readSaved() { try { return JSON.parse(sessionStorage.getItem('rk_last_order')) } catch { return null } }
import { useSeo } from '../hooks/useSeo.js'

export default function OrderSuccess() {
  const { state } = useLocation()
  const order = useMemo(() => state || readSaved(), [state])
  const { settings, waLink } = useSettings()
  const { notify } = useShop()
  useSeo({ title: 'Order placed', noindex: true })
  if (!order?.number) return <Navigate to="/products" replace />

  const step = nextStepAfterOrder(order.paymentMethod, order, { shopName: settings.shopName, waLink })
  const waUrl = step.kind === 'whatsapp' ? step.url : step.whatsappUrl
  const copy = async () => { try { await navigator.clipboard.writeText(order.number); notify('Order ID copied') } catch { notify(order.number) } }
  const pickup = order.paymentMethod === 'shop_pickup'
  return (
    <div className="container-x flex justify-center py-10">
      <div className="w-full max-w-xl space-y-5 rounded-2xl bg-white p-6 shadow-card">
        <div className="text-center">
          <CheckCircle2 size={56} className="mx-auto text-green-600" />
          <h1 className="mt-2 text-2xl font-bold text-navy">Order placed!</h1>
          <p className="mt-1 text-sm text-slate-600">Thank you, {order.name}. Your order is <strong>pending confirmation</strong> by {settings.shopName}.</p>
          <button onClick={copy} className="mx-auto mt-4 flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 font-mono text-lg font-bold text-navy" aria-label="Copy order ID">
            <span data-testid="order-number">{order.number}</span><Copy size={16} />
          </button>
          <p className="mt-1 text-xs text-slate-500">Keep this Order ID. You will need it if you contact the shop.</p>
        </div>

        <div className="rounded-xl border p-4 text-sm">
          <ul className="space-y-1.5">
            {order.items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.name} × {i.qty}</span><span className="font-medium">{formatPrice(i.price * i.qty)}</span></li>)}
          </ul>
          <div className="mt-3 space-y-1 border-t pt-3">
            {order.discount > 0 && <p className="flex justify-between text-green-700"><span>Discount</span><span>-{formatPrice(order.discount)}</span></p>}
            <p className="flex justify-between text-base font-bold text-navy"><span>Total</span><span data-testid="order-total">{formatPrice(order.total)}</span></p>
            <p className="flex justify-between text-slate-600"><span>Payment</span><span>{PAYMENT_LABEL[order.paymentMethod]}</span></p>
          </div>
        </div>

        {pickup ? (
          <p className="flex gap-2 rounded-lg bg-teal-50 p-3 text-sm text-teal-900"><Store size={18} className="shrink-0" /><span>Collect your order from <strong>{settings.address}</strong> ({settings.hours}). We will tell you when it is ready.</span></p>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">Delivery to: {[order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')}</p>
        )}

        {order.paymentMethod === 'whatsapp' && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">Tap the green button to send your order details to the shop on WhatsApp. The shop confirms the order with you there.</p>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {waUrl && <a data-testid="wa-order" href={waUrl} target="_blank" rel="noopener noreferrer"
            className={`btn py-3 text-white ${step.kind === 'whatsapp' ? 'bg-green-700 hover:bg-green-800 sm:col-span-2' : 'bg-green-700 hover:bg-green-800'}`}><MessageCircle size={18} /> {step.kind === 'whatsapp' ? 'Confirm order on WhatsApp' : 'Send order details on WhatsApp'}</a>}
          {order.loggedIn ? <Link to="/orders" className="btn btn-primary">View my orders</Link> : <Link to="/login?next=/orders" className="btn btn-outline">Log in to track orders</Link>}
          <Link to="/products" className="btn btn-outline">Continue shopping</Link>
        </div>
        {!waUrl && <p className="text-center text-xs text-slate-500">Questions? Call the shop{settings.phone ? ` on ${settings.phone}` : ''} and quote your Order ID.</p>}
      </div>
    </div>
  )
}
