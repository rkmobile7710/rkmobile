import { useState, useMemo } from 'react'
import { Eye, MessageCircle, Phone, ShoppingBag, MapPin, Check, StickyNote } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, StatusBadge, TableWrap, Th, Td, Empty, SearchInput, FilterTabs, SummaryStrip, Avatar, Pill, Busy } from '../components/ui.jsx'
import { ORDER_STATUSES } from '../../lib/constants.js'
import { formatPrice, fmtDate } from '../../lib/utils.js'
import { customerWaUrl } from '../../lib/whatsapp.js'

const FLOW = ORDER_STATUSES.filter((s) => s !== 'Cancelled')      // the normal journey of an order
const payTone = { paid: 'green', unpaid: 'amber', refunded: 'slate' }
const DAY = 86_400_000
const RANGES = { '': 'Any date', today: 'Today', 7: 'Last 7 days', 30: 'Last 30 days' }
const inRange = (date, r) => {
  if (!r) return true
  const t = new Date(date).getTime()
  if (r === 'today') return new Date(date).toDateString() === new Date().toDateString()
  return Date.now() - t <= Number(r) * DAY
}

// Where the order is on its journey. A cancelled order shows a single red notice instead.
function Progress({ status }) {
  if (status === 'Cancelled') return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">This order was cancelled.</p>
  const at = FLOW.indexOf(status)
  return (
    <ol aria-label="Order progress" className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
      {FLOW.map((s, i) => (
        <li key={s} aria-current={i === at ? 'step' : undefined} className="flex min-w-[78px] flex-1 flex-col items-center text-center">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i < at ? 'bg-green-700 text-white' : i === at ? 'bg-brand text-white ring-4 ring-blue-100' : 'bg-slate-200 text-slate-500'}`}>{i < at ? <Check size={14} /> : i + 1}</span>
          <span className={`mt-1 text-[11px] leading-tight ${i === at ? 'font-bold text-navy' : 'text-slate-500'}`}>{s}</span>
        </li>))}
    </ol>
  )
}

function Detail({ order, onClose }) {
  const { setOrderStatus, setOrderPaymentStatus, settings, notify } = useAdmin()
  const wa = customerWaUrl(order.phone, `Hello ${order.customer}, this is ${settings.shopName} about your order ${order.number} (${formatPrice(order.total)}).`)
  const [status, setStatus] = useState(order.status); const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false)
  const apply = async () => {
    setBusy(true)
    const done = await setOrderStatus(order.id, status)     // DB trigger adjusts stock; errors (e.g. not enough stock) show as a toast
    setBusy(false)
    if (done) { notify(`Order ${order.number} marked ${status}`); onClose() }
  }
  const units = order.items.reduce((s, i) => s + i.qty, 0)
  const box = 'rounded-xl border border-slate-200 p-3.5'
  return (
    <Modal wide title={`Order ${order.number}`} subtitle={`Placed ${fmtDate(order.date)} · ${units} ${units === 1 ? 'item' : 'items'}`} onClose={onClose}
      footer={<div className="flex w-full flex-wrap items-end gap-3">
        <label className="min-w-[180px] flex-1 text-sm font-medium">Update status
          <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <button className="btn btn-outline" onClick={onClose}>Close</button>
        <button className="btn btn-primary" disabled={busy || status === order.status} onClick={() => (status === 'Cancelled' ? setConfirm(true) : apply())}><Busy on={busy} busyText="Updating…">Update</Busy></button>
      </div>}>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><span className="text-slate-500">Current status</span><StatusBadge s={order.status} /></div>
        <Progress status={order.status} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={box}>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Customer</p>
            <div className="flex items-center gap-3"><Avatar name={order.customer} className="h-10 w-10" /><div className="min-w-0"><p className="truncate font-semibold text-navy">{order.customer}</p><a className="text-brand" href={`tel:+91${order.phone}`}>{order.phone}</a></div></div>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-outline !px-3 !py-1.5" href={`tel:+91${order.phone}`}><Phone size={14} /> Call</a>
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn !px-3 !py-1.5 bg-green-700 text-white hover:bg-green-800"><MessageCircle size={14} /> WhatsApp</a>}
            </div>
          </div>
          <div className={box}>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{order.isPickup ? 'Pickup' : 'Delivery'} and payment</p>
            <p className="flex gap-1.5"><MapPin size={15} className="mt-0.5 shrink-0 text-slate-500" /><span>{order.address}</span></p>
            <p className="mt-2 font-medium">{order.payment}</p>
            <label className="mt-2 flex items-center gap-2 text-slate-500">Payment status
              <select aria-label="Payment status" className="input !w-auto !py-1.5" value={order.paymentStatus} onChange={async (e) => { if (await setOrderPaymentStatus(order.id, e.target.value)) notify(`Payment marked ${e.target.value}`) }}>
                <option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>
          </div>
        </div>
        {order.notes && <div className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-900"><StickyNote size={16} className="mt-0.5 shrink-0" /><div><p className="text-xs font-bold uppercase tracking-wide">Customer note</p><p>{order.notes}</p></div></div>}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm"><thead><tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><th className="px-3 py-2">Item</th><th className="px-2">Price</th><th className="px-2">Qty</th><th className="px-3 text-right">Amount</th></tr></thead><tbody>
            {order.items.map((l) => <tr key={l.id} className="border-t"><td className="px-3 py-2 font-medium">{l.name}</td><td className="px-2 text-slate-500">{formatPrice(l.price)}</td><td className="px-2">×{l.qty}</td><td className="px-3 text-right">{formatPrice(l.price * l.qty)}</td></tr>)}
            {order.discount > 0 && <tr className="border-t text-green-700"><td colSpan={3} className="px-3 py-2">Discount</td><td className="px-3 text-right">-{formatPrice(order.discount)}</td></tr>}
            <tr className="border-t bg-slate-50 font-bold"><td colSpan={3} className="px-3 py-2.5">Total</td><td className="px-3 text-right">{formatPrice(order.total)}</td></tr></tbody></table>
        </div>
        <p className="text-xs text-slate-500">Confirming an order reduces stock automatically. Cancelling a confirmed order puts the stock back.</p>
      </div>
      {confirm && <ConfirmDialog title="Cancel this order?" confirmText="Cancel order" text="The order will be marked Cancelled and any reserved stock returned." onClose={() => setConfirm(false)} onConfirm={apply} />}
    </Modal>
  )
}

export default function Orders() {
  const { orders } = useAdmin()
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [pay, setPay] = useState(''); const [range, setRange] = useState(''); const [open, setOpen] = useState(null)
  const list = useMemo(() => orders.filter((o) => (!st || o.status === st) && (!pay || o.paymentStatus === pay) && inRange(o.date, range)
    && `${o.number} ${o.customer} ${o.phone}`.toLowerCase().includes(q.toLowerCase())), [orders, q, st, pay, range])
  const pg = usePaged(list, 20, `${q}|${st}|${pay}|${range}`)
  const current = open && orders.find((o) => o.id === open)
  const n = (s) => orders.filter((o) => o.status === s).length
  const filtered = q || st || pay || range
  return (
    <>
      <PageHeader title="Orders" subtitle={`${orders.length} orders`} />
      <SummaryStrip items={[['All orders', orders.length], ['Pending', n('Pending'), 'text-amber-700'], ['Delivered', n('Delivered'), 'text-green-700'], ['Cancelled', n('Cancelled'), 'text-red-600']]} />
      <FilterTabs label="Filter by status" value={st} onChange={setSt} items={[['', 'All', orders.length], ...ORDER_STATUSES.map((s) => [s, s, n(s)])]} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput label="Search orders" placeholder="Order ID, customer, phone…" value={q} onChange={setQ} />
        <select aria-label="Filter by payment status" className="input !w-auto" value={pay} onChange={(e) => setPay(e.target.value)}><option value="">Any payment</option><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select>
        <select aria-label="Filter by date" className="input !w-auto" value={range} onChange={(e) => setRange(e.target.value)}>{Object.entries(RANGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {!list.length ? <Empty icon={ShoppingBag} text={orders.length ? 'No orders match your filters.' : 'No orders yet. New customer orders will appear here.'}
        action={orders.length > 0 && filtered && <button className="btn btn-outline" onClick={() => { setQ(''); setSt(''); setPay(''); setRange('') }}>Clear filters</button>} /> : (
        <TableWrap><thead><tr><Th>Order</Th><Th>Customer</Th><Th>Items</Th><Th>Amount</Th><Th>Payment</Th><Th>Date</Th><Th>Status</Th><Th>View</Th></tr></thead><tbody>
          {pg.rows.map((o) => (<tr key={o.id} className="transition hover:bg-slate-50/70"><Td className="font-mono text-xs font-bold text-navy">{o.number}</Td>
            <Td><div className="flex items-center gap-2.5"><Avatar name={o.customer} className="hidden md:flex" /><div className="text-left md:text-left"><p className="font-medium">{o.customer}</p><p className="text-xs text-slate-500">{o.phone}</p></div></div></Td>
            <Td className="max-w-[220px]"><p className="line-clamp-2 text-xs text-slate-600">{o.items.map((i) => `${i.name.slice(0, 22)} ×${i.qty}`).join(', ')}</p></Td>
            <Td className="font-semibold">{formatPrice(o.total)}</Td>
            <Td><div className="flex flex-col items-end gap-1 md:items-start"><span className="text-xs">{o.payment}</span><Pill tone={payTone[o.paymentStatus] || 'slate'}>{o.paymentStatus}</Pill></div></Td>
            <Td>{fmtDate(o.date)}</Td><Td><StatusBadge s={o.status} /></Td>
            <Td><button aria-label={`View order ${o.number}`} title="View details" className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setOpen(o.id)}><Eye size={16} /></button></Td></tr>))}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {current && <Detail order={current} onClose={() => setOpen(null)} />}
    </>
  )
}
