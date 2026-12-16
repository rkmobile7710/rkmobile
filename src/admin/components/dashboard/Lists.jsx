import { Link } from 'react-router-dom'
import { Activity, CheckCircle2, ShoppingBag, TrendingUp, Package } from 'lucide-react'
import { Panel, Nothing, More } from './parts.jsx'
import { StatusBadge } from '../ui.jsx'
import { topSelling, lowStockList } from '../../lib/stats.js'
import { timeAgo } from '../../lib/activity.js'
import { formatPrice, fmtDate } from '../../../lib/utils.js'

const Thumb = ({ p }) => p.images[0]
  ? <img src={p.images[0].url} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg border border-slate-100 object-cover" />
  : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400"><Package size={18} /></span>

export function TopSelling({ products }) {
  const best = topSelling(products)
  return (
    <Panel testId="top-selling" title="Top Selling Products" note="Units sold on confirmed orders" action={<More to="/admin/products" />}>
      {!best.length ? <Nothing icon={TrendingUp} text="Sales will show here once orders are confirmed." /> : (
        <ol className="space-y-3">{best.map((p) => (
          <li key={p.id} className="flex items-center gap-3"><Thumb p={p} />
            <div className="min-w-0 flex-1"><div className="flex justify-between gap-2 text-sm"><span className="truncate font-medium">{p.name}</span><span className="shrink-0 font-bold text-navy">{p.sold} sold</span></div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${(p.sold / best[0].sold) * 100}%` }} /></div></div>
          </li>))}</ol>)}
    </Panel>
  )
}

export function LowStock({ products }) {
  const low = lowStockList(products)
  return (
    <Panel testId="low-stock" title="Low Stock Alerts" note={low.length ? `${low.length} product${low.length === 1 ? '' : 's'} need restocking` : undefined} action={<More to="/admin/inventory">Update stock</More>}>
      {!low.length ? <Nothing icon={CheckCircle2} text={products.length ? 'All products are well stocked.' : 'No products yet.'} /> : (
        <ul className="space-y-3">{low.slice(0, 5).map((p) => (
          <li key={p.id} className="flex items-center gap-3 text-sm"><Thumb p={p} /><span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.stock === 0 ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</span></li>))}
          {low.length > 5 && <li className="text-xs text-slate-500">+ {low.length - 5} more in Inventory</li>}</ul>)}
    </Panel>
  )
}

export function RecentOrders({ orders, className }) {
  return (
    <Panel testId="recent-orders" title="Recent Orders" className={className} action={<More to="/admin/orders" />}>
      {!orders.length ? <Nothing icon={ShoppingBag} text="No orders yet. New customer orders will appear here." /> : (
        <ul className="divide-y divide-slate-100">{orders.slice(0, 6).map((o) => (
          <li key={o.id}><Link to="/admin/orders" className="-mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 text-sm transition hover:bg-slate-50">
            <span className="min-w-0 flex-1 basis-40"><span className="block truncate font-semibold text-navy">{o.number}</span><span className="block truncate text-xs text-slate-500">{o.customer} · {fmtDate(o.date)}</span></span>
            <span className="font-semibold">{formatPrice(o.total)}</span><span className="sm:w-32 sm:text-right"><StatusBadge s={o.status} /></span></Link></li>))}</ul>)}
    </Panel>
  )
}

export function RecentActivity({ activity }) {
  return (
    <Panel testId="recent-activity" title="Recent Admin Activity" note="Changes made from this browser">
      {!activity.length ? <Nothing icon={Activity} text="Your changes (orders, stock, products and more) will be listed here." /> : (
        <ul className="ml-1.5 space-y-4 border-l border-slate-200">{activity.slice(0, 6).map((e, i) => (
          <li key={`${e.at}-${i}`} className="relative pl-4 text-sm"><span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand" />
            <p className="break-words font-medium">{e.text}</p><p className="text-xs text-slate-500">{timeAgo(e.at)}</p></li>))}</ul>)}
    </Panel>
  )
}
