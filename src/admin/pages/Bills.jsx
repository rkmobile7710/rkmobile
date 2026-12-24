import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Printer, Trash2 } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Modal, Field, Card } from '../components/ui.jsx'
import BillSheet from '../components/BillSheet.jsx'
import { billTotal } from '../../lib/bill.js'
import { supabase } from '../../lib/supabase.js'

const row = { name: '', qty: 1, rate: '' }
const blank = { orderId: null, name: '', mobile: '', address: '', model: '', imei: '', advance: '', items: [row] }

function fromOrder(o) {
  const items = o.items.map((i) => ({ name: i.name.slice(0, 42), qty: i.qty, rate: i.price }))
  const extra = Math.round((o.total - billTotal(items)) * 100) / 100
  if (extra) items.push({ name: extra < 0 ? 'Discount' : 'Other charges', qty: 1, rate: extra })
  return { ...blank, orderId: o.id, name: o.customer, mobile: o.phone, address: o.address.slice(0, 85), advance: o.paymentStatus === 'paid' ? o.total : '', items }
}

export default function Bills() {
  const { orders, notify } = useAdmin()
  const [bills, setBills] = useState([]); const [form, setForm] = useState(blank); const [view, setView] = useState(null); const [busy, setBusy] = useState(false)
  const load = async () => {
    const { data, error } = await supabase.from('bills').select('*').order('bill_no', { ascending: false }).limit(200)
    if (error) notify(error.message, 'err'); else setBills(data)
  }
  useEffect(() => { load() }, [])
  useEffect(() => { document.body.classList.toggle('printing-bill', !!view); return () => document.body.classList.remove('printing-bill') }, [view])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const setItem = (n, k, v) => setForm({ ...form, items: form.items.map((i, x) => (x === n ? { ...i, [k]: v } : i)) })

  const pickOrder = async (e) => {
    const o = orders.find((x) => String(x.id) === e.target.value)
    if (!o) return setForm(blank)
    const { data, error } = await supabase.from('bills').select('*').eq('order_id', o.id).maybeSingle()
    if (error) return notify(error.message, 'err')
    if (data) return setView(data) // one bill per order
    if (o.items.length > 8) notify('A bill has 9 rows. Please check this order.', 'err')
    setForm(fromOrder(o))
  }

  const save = async (e) => {
    e.preventDefault()
    const { orderId, ...d } = form
    d.items = d.items.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), qty: Number(i.qty), rate: Number(i.rate) }))
    const total = billTotal(d.items)
    if (!d.name.trim()) return notify('Enter the customer name', 'err')
    if (!d.items.length || d.items.length > 9 || d.items.some((i) => !(i.qty > 0) || !Number.isFinite(i.rate))) return notify('Add 1 to 9 items with quantity and rate', 'err')
    if (total < 0 || Number(d.advance) < 0 || Number(d.advance) > total) return notify('Check the total and advance amount', 'err')
    setBusy(true)
    const { data, error } = await supabase.from('bills').insert({ order_id: orderId, data: d }).select().single()
    setBusy(false)
    if (error) return notify(error.message, 'err')
    setForm(blank); setView(data); load()
  }

  const input = (k, label, max) => <Field label={label}><input className="input" maxLength={max} value={form[k]} onChange={set(k)} /></Field>
  return (
    <>
      <PageHeader title="Bills" subtitle="Shop sales and website orders" />
      <Card>
        <form onSubmit={save} noValidate className="space-y-4">
          <Field label="Bill for">
            <select className="input" value={form.orderId || ''} onChange={pickOrder}>
              <option value="">Offline sale (at the shop)</option>
              {orders.filter((o) => o.statusValue !== 'cancelled').map((o) => <option key={o.id} value={o.id}>Online order {o.number}, {o.customer}, ₹{o.total}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">{input('name', 'Customer name *', 48)}{input('mobile', 'Mobile', 15)}{input('address', 'Address', 85)}{input('model', 'Model', 34)}{input('imei', 'IMEI no.', 40)}</div>
          {form.items.map((i, n) => (
            <div key={n} className="grid grid-cols-[1fr_4rem_6rem_auto] gap-2">
              <input className="input" aria-label="Description" placeholder="Description" maxLength={42} value={i.name} onChange={(e) => setItem(n, 'name', e.target.value)} />
              <input className="input" aria-label="Quantity" type="number" min="1" value={i.qty} onChange={(e) => setItem(n, 'qty', e.target.value)} />
              <input className="input" aria-label="Rate" placeholder="Rate" type="number" step="0.01" value={i.rate} onChange={(e) => setItem(n, 'rate', e.target.value)} />
              <button type="button" aria-label="Remove item" className="p-2 text-red-500" onClick={() => setForm({ ...form, items: form.items.filter((_, x) => x !== n) })}><Trash2 size={16} /></button>
            </div>))}
          {form.items.length < 9 && <button type="button" className="btn btn-outline" onClick={() => setForm({ ...form, items: [...form.items, row] })}><Plus size={16} /> Add item</button>}
          <div className="flex flex-wrap items-end justify-between gap-3">
            {input('advance', 'Advance (₹)', 12)}
            <p className="text-lg font-bold text-navy">Total ₹{billTotal(form.items).toLocaleString('en-IN')}</p>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Generate bill'}</button>
          </div>
        </form>
      </Card>

      <h2 className="mb-2 mt-6 font-bold text-navy">Saved bills</h2>
      <Card>{!bills.length ? <p className="text-sm text-slate-500">No bills yet.</p> : bills.map((b) => (
        <button key={b.id} type="button" onClick={() => setView(b)} className="flex w-full justify-between gap-3 border-b border-slate-100 py-2 text-left text-sm hover:bg-slate-50">
          <span>Bill {b.bill_no}: {b.data.name}{b.order_id ? ' (online)' : ''}</span><span>₹{billTotal(b.data.items).toLocaleString('en-IN')}</span>
        </button>))}</Card>

      {view && <Modal wide title={`Bill ${view.bill_no}`} onClose={() => setView(null)}
        footer={<button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>}>
        <BillSheet bill={view} />
      </Modal>}
      {view && createPortal(<div className="bill-print"><BillSheet bill={view} /></div>, document.body)}
    </>
  )
}
