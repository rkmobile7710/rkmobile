import { useState } from 'react'
import { Search, Plus, Minus, AlertTriangle } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, TableWrap, Th, Td, Empty } from '../components/ui.jsx'
import { LOW_STOCK } from '../../lib/constants.js'

const whole = (v) => v !== '' && /^\d+$/.test(String(v)) && Number(v) <= 100000

export default function Inventory() {
  const { products, saveProduct, adjustStock, notify } = useAdmin()
  const [q, setQ] = useState(''); const [f, setF] = useState(''); const [exact, setExact] = useState({}); const [delta, setDelta] = useState({})
  const low = products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK), out = products.filter((p) => p.stock === 0)
  const list = products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase()) && (!f || (f === 'out' ? p.stock === 0 : p.stock > 0 && p.stock <= LOW_STOCK)))
  const pg = usePaged(list, 20, q)

  // "+ / -" goes through the database function admin_adjust_stock(): one atomic statement, never overwrites a concurrent order deduction.
  const adjust = async (p, sign) => {
    const raw = delta[p.id] ?? '1'
    if (!whole(raw) || Number(raw) < 1) return notify('Enter a whole number of 1 or more', 'err')
    if (await adjustStock(p.id, sign * Number(raw))) { setDelta(({ [p.id]: _, ...rest }) => rest); notify(`Stock ${sign > 0 ? 'increased' : 'reduced'} by ${raw}`) }
  }
  const setExactStock = async (p) => {
    const v = exact[p.id]
    if (!whole(v)) return notify('Enter a whole number, 0 or more', 'err')
    if (await saveProduct({ id: p.id, stock: Number(v) })) { setExact(({ [p.id]: _, ...rest }) => rest); notify('Stock set') }
  }
  return (
    <>
      <PageHeader title="Inventory" subtitle={`Low stock threshold: ${LOW_STOCK} units. Stock is reduced automatically when you confirm an order, and restored if a confirmed order is cancelled.`} />
      {(low.length > 0 || out.length > 0) && (
        <div role="alert" data-testid="low-stock-banner" className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 shrink-0" size={18} />
          <div><p className="font-semibold">{out.length} out of stock · {low.length} running low</p>
            <p className="text-xs">{[...out, ...low].slice(0, 6).map((p) => `${p.name} (${p.stock})`).join(', ')}{out.length + low.length > 6 ? '…' : ''}</p></div>
        </div>)}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Search inventory" placeholder="Search name or SKU…" className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Stock filter" className="input !w-auto" value={f} onChange={(e) => setF(e.target.value)}><option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
      </div>
      {!list.length ? <Empty text={products.length ? 'No products match.' : 'No products yet. Add products to manage their stock.'} /> : (
        <TableWrap><thead><tr><Th>Product</Th><Th>SKU</Th><Th>Status</Th><Th>Stock</Th><Th>Add / remove</Th><Th>Set exact</Th></tr></thead><tbody>
          {pg.rows.map((p) => (<tr key={p.id} data-testid="inv-row"><Td className="font-medium text-navy">{p.name}</Td><Td>{p.sku}</Td>
            <Td>{p.stock === 0 ? <span className="font-semibold text-red-600">Out of stock</span> : p.stock <= LOW_STOCK ? <span className="font-semibold text-orange-600">Low stock</span> : <span className="text-green-600">In stock</span>}</Td>
            <Td><span data-testid="inv-stock" className="font-semibold">{p.stock}</span></Td>
            <Td><div className="flex items-center gap-1.5">
              <button aria-label={`Remove stock of ${p.name}`} className="btn btn-outline !px-2" onClick={() => adjust(p, -1)}><Minus size={14} /></button>
              <input type="number" min="1" step="1" aria-label={`Quantity to add or remove for ${p.name}`} className="input !w-16 text-center" value={delta[p.id] ?? '1'} onChange={(e) => setDelta({ ...delta, [p.id]: e.target.value })} />
              <button aria-label={`Add stock to ${p.name}`} className="btn btn-outline !px-2" onClick={() => adjust(p, 1)}><Plus size={14} /></button></div></Td>
            <Td><div className="flex gap-2"><input type="number" min="0" step="1" aria-label={`Set exact stock for ${p.name}`} className="input !w-24" value={exact[p.id] ?? ''} placeholder="New qty" onChange={(e) => setExact({ ...exact, [p.id]: e.target.value })} />
              <button className="btn btn-primary" disabled={exact[p.id] === undefined} onClick={() => setExactStock(p)}>Set</button></div></Td></tr>))}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
    </>
  )
}
