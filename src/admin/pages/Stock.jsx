import { Fragment, useState } from 'react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Field, Card } from '../components/ui.jsx'
import { useStock, StockTiles } from '../components/StockSummary.jsx'
import { supabase } from '../../lib/supabase.js'
import { formatPrice } from '../../lib/utils.js'

const blank = { id: '', qty: '', cost: '', sell: '', add: true }

export default function Stock() {
  const { products, notify, reload } = useAdmin()
  const { rows, load } = useStock()
  const [f, setF] = useState(blank); const [busy, setBusy] = useState(false); const [q, setQ] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const call = async (fn, args, done) => {
    setBusy(true)
    const { error } = await supabase.rpc(fn, args)
    if (error) notify(error.message, 'err')
    else { notify(done); await Promise.all([load(), reload('products')]) }
    setBusy(false); return !error
  }
  const save = async (e) => {
    e.preventDefault()
    if (!f.id || !(Number.isInteger(Number(f.qty)) && f.qty > 0) || f.cost === '' || !(f.cost >= 0) || !(f.sell > 0)) return notify('Choose a product and enter quantity, cost and selling price', 'err')
    if (await call('admin_add_batch', { p_product: f.id, p_qty: Number(f.qty), p_cost: Number(f.cost), p_sell: Number(f.sell), p_add: f.add, p_update_price: false }, 'Stock entry saved')) setF(blank)
  }
  const num = (k, label) => <Field label={label}><input className="input" type="number" min="0" step={k === 'qty' ? 1 : 0.01} value={f[k]} onChange={set(k)} /></Field>
  const shown = rows.filter((r) => r.product.name.toLowerCase().includes(q.toLowerCase()))
  const [open, setOpen] = useState(null)
  const profit = f.cost !== '' && f.qty > 0 && f.sell > 0 ? (f.sell - f.cost) * f.qty : null

  return (
    <div className="space-y-5">
      <PageHeader title="Purchases & Stock" subtitle="Enter what you bought, then check your stock below" />
      <StockTiles rows={rows} />

      <Card>
        <h2 className="mb-3 font-bold text-navy">1. Add a purchase</h2>
        <form onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3"><Field label="Product"><select className="input" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value, sell: products.find((p) => String(p.id) === e.target.value)?.price ?? '' })}>
            <option value="">Choose a product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name} (stock {p.stock})</option>)}</select></Field></div>
          {num('qty', 'How many pieces')}{num('cost', 'Buying price of 1 piece (₹)')}{num('sell', 'Selling price of 1 piece (₹)')}
          <fieldset className="space-y-1 text-sm sm:col-span-3">
            <legend className="mb-1 font-semibold text-navy">What is this entry?</legend>
            <label className="flex gap-2"><input type="radio" name="kind" checked={f.add} onChange={() => setF({ ...f, add: true })} /> New stock has arrived (stock count goes up)</label>
            <label className="flex gap-2"><input type="radio" name="kind" checked={!f.add} onChange={() => setF({ ...f, add: false })} /> Price of stock already in the shop (count stays the same)</label>
          </fieldset>
          <p className="text-sm text-slate-600 sm:col-span-2">{profit === null ? 'Fill all boxes to see the profit.' : `Total paid ${formatPrice(f.cost * f.qty)} · Profit if all sold ${formatPrice(profit)}`}</p>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save purchase'}</button>
        </form>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-navy">2. Your stock</h2>
          <input className="input max-w-xs" aria-label="Search product" placeholder="Search product" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-slate-500"><tr>{['Product', 'In stock', 'Selling price', 'MRP', 'Stock cost', 'History'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{shown.map((r) => (
            <Fragment key={r.product.id}>
              <tr className="border-t border-slate-100">
                <td className="p-2 font-semibold text-navy">{r.product.name}</td><td className="p-2">{r.product.stock}</td>
                <td className="p-2">{formatPrice(r.product.price)}</td><td className="p-2">{formatPrice(r.product.mrp)}</td>
                <td className="p-2">{r.lots.length ? formatPrice(r.cost) : 'Not entered'}{r.lots.length > 0 && r.unpriced > 0 && <span className="block text-xs text-amber-700">{r.unpriced} pcs without price</span>}</td>
                <td className="p-2">{r.lots.length > 0 ? <button type="button" className="font-semibold text-brand underline" aria-expanded={open === r.product.id} onClick={() => setOpen(open === r.product.id ? null : r.product.id)}>{open === r.product.id ? 'Hide' : `View (${r.lots.length})`}</button> : '—'}</td>
              </tr>
              {open === r.product.id && <tr><td colSpan={6} className="bg-slate-50 p-3"><table className="w-full">
                <thead className="text-slate-500"><tr>{['Date', 'Bought', 'Left', 'Buying', 'Selling', 'Profit per piece', ''].map((h) => <th key={h} className="py-1">{h}</th>)}</tr></thead>
                <tbody>{r.lots.map((b) => (
                  <tr key={b.id} className="border-t border-slate-200">
                    <td className="py-1">{new Date(b.created_at).toLocaleDateString('en-IN')}</td><td>{b.qty}</td><td>{b.remaining}</td>
                    <td>{formatPrice(b.cost_price)}</td><td>{formatPrice(b.sell_price)}</td><td>{formatPrice(b.sell_price - b.cost_price)}</td>
                    <td><button type="button" className="text-red-600" disabled={busy} onClick={() => call('admin_delete_batch', { p_id: b.id }, 'Entry deleted')}>Delete</button></td>
                  </tr>))}</tbody></table></td></tr>}
            </Fragment>))}</tbody>
        </table></div>
        {!shown.length && <p className="py-3 text-sm text-slate-500">No products found.</p>}
      </Card>
    </div>
  )
}
