import { useState } from 'react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Field, Card } from '../components/ui.jsx'
import { useStock, StockTiles } from '../components/StockSummary.jsx'
import { supabase } from '../../lib/supabase.js'
import { formatPrice } from '../../lib/utils.js'

const blank = { id: '', qty: '', cost: '', sell: '', add: true, web: true }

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
    if (await call('admin_add_batch', { p_product: f.id, p_qty: Number(f.qty), p_cost: Number(f.cost), p_sell: Number(f.sell), p_add: f.add, p_update_price: f.web }, 'Stock entry saved')) setF(blank)
  }
  const num = (k, label) => <Field label={label}><input className="input" type="number" min="0" step={k === 'qty' ? 1 : 0.01} value={f[k]} onChange={set(k)} /></Field>
  const shown = rows.filter((r) => r.product.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="space-y-5">
      <PageHeader title="Purchases & Stock" subtitle="Each new lot keeps its own cost and selling price" />
      <StockTiles rows={rows} />
      <Card>
        <form onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-4"><Field label="Product"><select className="input" value={f.id} onChange={set('id')}>
            <option value="">Choose a product</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name} (stock {p.stock})</option>)}</select></Field></div>
          {num('qty', 'Quantity')}{num('cost', 'Cost per piece (₹)')}{num('sell', 'Selling price (₹)')}
          <button className="btn btn-primary self-end" disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</button>
          <label className="flex gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.add} onChange={set('add')} /> New stock (add to stock count)</label>
          <label className="flex gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.web} onChange={set('web')} /> Use this selling price on the website</label>
        </form>
      </Card>
      <input className="input max-w-xs" aria-label="Search product" placeholder="Search product" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.map((r) => (
        <Card key={r.product.id}>
          <p className="font-bold text-navy">{r.product.name}</p>
          <p className="text-sm text-slate-600">Bought {r.bought} · In stock {r.product.stock} · Website price {formatPrice(r.product.price)} · Stock cost {formatPrice(r.cost)}{r.unpriced ? ` · ${r.unpriced} without cost` : ''}</p>
          {r.lots.length > 0 && <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="text-slate-500"><tr>{['Date', 'Bought', 'Left', 'Cost', 'Selling', 'Profit/pc', ''].map((h) => <th key={h} className="py-1">{h}</th>)}</tr></thead>
            <tbody>{r.lots.map((b) => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="py-1">{new Date(b.created_at).toLocaleDateString('en-IN')}</td><td>{b.qty}</td><td>{b.remaining}</td>
                <td>{formatPrice(b.cost_price)}</td><td>{formatPrice(b.sell_price)}</td><td>{formatPrice(b.sell_price - b.cost_price)}</td>
                <td><button type="button" className="text-red-600" disabled={busy} onClick={() => call('admin_delete_batch', { p_id: b.id }, 'Entry deleted')}>Delete</button></td>
              </tr>))}</tbody></table></div>}
        </Card>))}
    </div>
  )
}
