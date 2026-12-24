import { useEffect, useState } from 'react'
import { useAdmin } from '../context/AdminContext.jsx'
import { StatCard } from './dashboard/parts.jsx'
import { IndianRupee, Boxes, CheckCircle2, AlertTriangle } from 'lucide-react'
import { summarise } from '../../lib/stock.js'
import { supabase } from '../../lib/supabase.js'
import { formatPrice } from '../../lib/utils.js'

export function useStock() {
  const { products, notify } = useAdmin()
  const [batches, setBatches] = useState([])
  const load = async () => {
    const { data, error } = await supabase.from('stock_batches').select('*').order('created_at', { ascending: false }).limit(1000)
    if (error) notify(error.message, 'err'); else setBatches(data)
  }
  useEffect(() => { load() }, [])
  return { rows: summarise(products, batches), load }
}

export function StockTiles({ rows }) {
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0)
  const tiles = [
    { label: 'Items in stock', value: sum((r) => r.product.stock), icon: Boxes },
    { label: 'Stock cost', value: formatPrice(sum((r) => r.cost)), icon: IndianRupee },
    { label: 'Expected profit', value: formatPrice(sum((r) => r.profit)), icon: CheckCircle2 },
    { label: 'Items without cost', value: sum((r) => r.unpriced), icon: AlertTriangle },
  ]
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tiles.map((t) => <StatCard key={t.label} {...t} to="/admin/stock" />)}</div>
}

export default function StockSummary() {
  const { rows } = useStock()
  return <StockTiles rows={rows} />
}
