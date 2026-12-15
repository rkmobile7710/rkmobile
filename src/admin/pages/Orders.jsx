import { useState, useMemo } from 'react'
import { Search, Eye, MessageCircle } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, ConfirmDialog, StatusBadge, TableWrap, Th, Td, Empty } from '../components/ui.jsx'
import { ORDER_STATUSES } from '../../lib/constants.js'
import { formatPrice, fmtDate } from '../../lib/utils.js'
import { customerWaUrl } from '../../lib/whatsapp.js'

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
  return (
    <Modal title={`Order ${order.number}`} onClose={onClose} wide>
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div><p className="text-slate-500">Customer</p><p className="font-semibold">{order.customer}</p><a className="text-brand" href={`tel:+91${order.phone}`}>{order.phone}</a></div>
        <div><p className="text-slate-500">Delivery / Payment</p><p>{order.address}</p><p className="font-medium">{order.payment}</p></div>
        <div><p className="text-slate-500">Order date</p><p>{fmtDate(order.date)}</p></div>
        <div><p className="text-slate-500">Current status</p><StatusBadge s={order.status} /></div>
        <div><p className="text-slate-500">Payment status</p>
          <select aria-label="Payment status" className="input mt-1 !w-auto !py-1.5" value={order.paymentStatus} onChange={async (e) => { if (await setOrderPaymentStatus(order.id, e.target.value)) notify(`Payment marked ${e.target.value}`) }}>
            <option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></div>
        {wa && <div><p className="text-slate-500">Contact customer</p><a href={wa} target="_blank" rel="noopener noreferrer" className="btn mt-1 !py-1.5 bg-green-500 text-white hover:bg-green-600"><MessageCircle size={15} /> WhatsApp</a></div>}
        {order.notes && <div className="sm:col-span-2"><p className="text-slate-500">Customer note</p><p>{order.notes}</p></div>}
      </div>
      <table className="mt-4 w-full text-sm"><thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Item</th><th>Qty</th><th className="text-right">Amount</th></tr></thead><tbody>
        {order.items.map((l) => <tr key={l.id} className="border-t"><td className="py-2">{l.name}</td><td>{l.qty}</td><td className="text-right">{formatPrice(l.price * l.qty)}</td></tr>)}
        {order.discount > 0 && <tr className="border-t text-green-700"><td colSpan={2} className="py-2">Discount</td><td className="text-right">-{formatPrice(order.discount)}</td></tr>}
        <tr className="border-t font-bold"><td colSpan={2} className="py-2">Total</td><td className="text-right">{formatPrice(order.total)}</td></tr></tbody></table>
      <div className="mt-5 flex flex-wrap items-end gap-3 border-t pt-4">
        <label className="flex-1 text-sm font-medium">Update status<select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <button className="btn btn-primary" disabled={busy || status === order.status} onClick={() => (status === 'Cancelled' ? setConfirm(true) : apply())}>{busy ? 'Updating…' : 'Update'}</button>
      </div>
      <p className="mt-2 text-xs text-slate-400">Confirming an order reduces stock automatically. Cancelling a confirmed order puts the stock back.</p>
      {confirm && <ConfirmDialog title="Cancel this order?" confirmText="Cancel order" text="The order will be marked Cancelled and any reserved stock returned." onClose={() => setConfirm(false)} onConfirm={apply} />}
    </Modal>
  )
}

export default function Orders() {
  const { orders } = useAdmin()
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [open, setOpen] = useState(null)
  const list = useMemo(() => orders.filter((o) => (!st || o.status === st) && `${o.number} ${o.customer} ${o.phone}`.toLowerCase().includes(q.toLowerCase())), [orders, q, st])
  const pg = usePaged(list, 20, `${q}|${st}`)
  const current = open && orders.find((o) => o.id === open)
  return (
    <>
      <PageHeader title="Orders" subtitle={`${orders.length} orders`} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Search orders" placeholder="Order ID, customer, phone…" className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Filter by status" className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      {!list.length ? <Empty text={orders.length ? 'No orders match your filters.' : 'No orders yet. New customer orders will appear here.'} /> : (
        <TableWrap><thead><tr><Th>Order</Th><Th>Customer</Th><Th>Items</Th><Th>Amount</Th><Th>Payment</Th><Th>Date</Th><Th>Status</Th><Th>View</Th></tr></thead><tbody>
          {pg.rows.map((o) => (<tr key={o.id}><Td className="font-medium">{o.number}</Td><Td>{o.customer}<p className="text-xs text-slate-500">{o.phone}</p></Td>
            <Td>{o.items.map((i) => `${i.name.slice(0, 22)} ×${i.qty}`).join(', ')}</Td><Td>{formatPrice(o.total)}</Td><Td>{o.payment}</Td><Td>{fmtDate(o.date)}</Td><Td><StatusBadge s={o.status} /></Td>
            <Td><button aria-label={`View order ${o.number}`} className="rounded p-2 hover:bg-slate-100" onClick={() => setOpen(o.id)}><Eye size={16} /></button></Td></tr>))}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {current && <Detail order={current} onClose={() => setOpen(null)} />}
    </>
  )
}
