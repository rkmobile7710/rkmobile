import { useEffect } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, Check, XCircle, Star } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { EmptyState } from '../components/States.jsx'
import { fetchMyOrder } from '../services/orders.js'
import { orderEnquiryMessage } from '../lib/whatsapp.js'
import { STATUS_HELP } from '../lib/constants.js'
import { formatPrice, fmtDate } from '../lib/utils.js'

const FLOW = {
  delivery: [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Processing'], ['shipped', 'Shipped'], ['delivered', 'Delivered']],
  pickup: [['pending', 'Order placed'], ['confirmed', 'Confirmed'], ['processing', 'Processing'], ['ready_for_pickup', 'Ready for pickup'], ['delivered', 'Collected']],
}

function Timeline({ order }) {
  if (order.statusValue === 'cancelled') return <p className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700"><XCircle size={18} /> This order was cancelled.</p>
  const steps = FLOW[order.isPickup ? 'pickup' : 'delivery']
  // statuses that do not belong to this flow (e.g. "shipped" on a pickup order) map to the nearest step
  const order_ = ['pending', 'confirmed', 'processing', 'ready_for_pickup', 'shipped', 'delivered']
  const at = Math.max(0, steps.findIndex(([v]) => v === order.statusValue))
  const cur = steps.some(([v]) => v === order.statusValue) ? at : Math.max(0, steps.findLastIndex(([v]) => order_.indexOf(v) <= order_.indexOf(order.statusValue)))
  return (
    <ol className="flex" aria-label="Order progress">
      {steps.map(([v, label], i) => (
        <li key={v} className="flex flex-1 flex-col items-center text-center" aria-current={i === cur ? 'step' : undefined}>
          <div className="flex w-full items-center">
            <span className={`h-0.5 flex-1 ${i === 0 ? 'bg-transparent' : i <= cur ? 'bg-green-500' : 'bg-slate-200'}`} />
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i <= cur ? 'bg-green-700 text-white' : 'bg-slate-200 text-slate-500'}`}>{i <= cur ? <Check size={14} /> : i + 1}</span>
            <span className={`h-0.5 flex-1 ${i === steps.length - 1 ? 'bg-transparent' : i < cur ? 'bg-green-500' : 'bg-slate-200'}`} />
          </div>
          <span className={`mt-1 text-[11px] leading-tight sm:text-xs ${i === cur ? 'font-bold text-navy' : 'text-slate-500'}`}>{label}</span>
        </li>))}
    </ol>
  )
}
import { useSeo } from '../hooks/useSeo.js'

export default function OrderDetails() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  const { settings, waLink } = useSettings()
  const { data: o, isLoading, error } = useQuery({ queryKey: ['my-orders', user?.id, id], queryFn: () => fetchMyOrder(user.id, id), enabled: !!user, staleTime: 15_000 })
  useSeo({ title: o ? `Order ${o.number}` : 'Order', noindex: true })

  if (loading) return <div className="container-x py-10"><div className="h-40 animate-pulse rounded-2xl bg-slate-200" /></div>
  if (!user) return <Navigate to={`/login?next=/orders/${encodeURIComponent(id)}`} replace />
  if (isLoading) return <div className="container-x py-10"><div className="h-64 animate-pulse rounded-2xl bg-slate-200" /></div>
  if (error) return <div className="container-x py-12"><EmptyState title="Could not load this order" text="Please try again in a moment." action={<Link to="/orders" className="btn btn-primary">My orders</Link>} /></div>
  if (!o) return <div className="container-x py-12"><EmptyState title="Order not found" text="This order does not exist or belongs to another account." action={<Link to="/orders" className="btn btn-primary">My orders</Link>} /></div>

  const wa = waLink(orderEnquiryMessage(settings.shopName, o))
  return (
    <div className="container-x py-6">
      <Link to="/orders" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"><ArrowLeft size={16} /> All orders</Link>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="rounded-2xl bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h1 className="font-mono text-xl font-bold text-navy" data-testid="detail-number">{o.number}</h1><p className="text-xs text-slate-500">Placed on {fmtDate(o.date)}</p></div>
              <StatusBadge s={o.status} />
            </div>
            <div className="mt-5"><Timeline order={o} /></div>
            <p className="mt-4 text-sm text-slate-600">{STATUS_HELP[o.statusValue]}</p>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-card">
            <h2 className="mb-3 font-bold text-navy">Items</h2>
            <ul className="divide-y">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    {i.pid ? <Link to={`/products/${i.pid}`} className="font-medium text-navy hover:text-brand">{i.name}</Link> : <span className="font-medium text-navy">{i.name}</span>}
                    <p className="text-xs text-slate-500">{formatPrice(i.price)} × {i.qty}</p>
                    {o.statusValue === 'delivered' && i.pid && <Link to={`/products/${i.pid}#reviews`} className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-brand"><Star size={12} /> Write a review</Link>}
                  </div>
                  <span className="font-semibold">{formatPrice(i.price * i.qty)}</span>
                </li>))}
            </ul>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl bg-white p-5 text-sm shadow-card">
            <h2 className="mb-3 font-bold text-navy">Payment summary</h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between"><dt className="text-slate-600">Subtotal (MRP)</dt><dd>{formatPrice(o.subtotal)}</dd></div>
              <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>-{formatPrice(o.discount)}</dd></div>
              <div className="flex justify-between border-t pt-2 text-base font-bold text-navy"><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div>
              <div className="flex justify-between pt-1"><dt className="text-slate-600">Method</dt><dd>{o.payment}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Payment status</dt><dd className="capitalize">{o.paymentStatus}</dd></div>
            </dl>
          </section>
          <section className="rounded-2xl bg-white p-5 text-sm shadow-card">
            <h2 className="mb-2 font-bold text-navy">{o.isPickup ? 'Pickup' : 'Delivery address'}</h2>
            <p className="font-medium">{o.customer} · {o.phone}</p>
            <p className="mt-1 text-slate-600">{o.isPickup ? `${settings.address} (${settings.hours})` : o.address}</p>
            {o.notes && <p className="mt-3 border-t pt-3 text-slate-600"><span className="font-medium text-ink">Your note: </span>{o.notes}</p>}
          </section>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-700 py-3 text-white hover:bg-green-800"><MessageCircle size={18} /> Ask about this order on WhatsApp</a>}
        </aside>
      </div>
    </div>
  )
}
