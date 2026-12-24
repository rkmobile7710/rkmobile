import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Package, ShoppingBag, Clock, Users, IndianRupee, AlertTriangle, Plus, Boxes, Image, CheckCircle2, CalendarCheck, Star, RefreshCw } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import StockSummary from '../components/StockSummary.jsx'
import { PageHeader } from '../components/ui.jsx'
import { StatCard } from '../components/dashboard/parts.jsx'
import { SalesChart, OrdersChart } from '../components/dashboard/Charts.jsx'
import { TopSelling, LowStock, RecentOrders, RecentActivity } from '../components/dashboard/Lists.jsx'
import { LOAD_LIMIT, revenueSummary, lowStockList, averageRating } from '../lib/stats.js'
import { friendlyError } from '../../lib/errors.js'
import { formatPrice } from '../../lib/utils.js'

export default function Dashboard() {
  const { products, orders, reviews, customers, bookings, activity, loadError, reload, notify } = useAdmin()
  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    setBusy(true)
    try { await reload() } catch (e) { notify(friendlyError(e), 'err') }
    setBusy(false)
  }
  const refreshButton = <button className="btn btn-outline" onClick={refresh} disabled={busy}><RefreshCw size={16} className={busy ? 'animate-spin' : ''} /> {loadError ? 'Try again' : 'Refresh'}</button>

  // Data did not load: show no numbers at all rather than zeros that look real.
  if (loadError) return <PageHeader title="Dashboard" subtitle="Figures are hidden until the data loads.">{refreshButton}</PageHeader>

  const revenue = revenueSummary(orders)
  const low = lowStockList(products)
  const out = low.filter((p) => p.stock === 0).length
  const pending = orders.filter((o) => o.statusValue === 'pending').length
  const rating = averageRating(reviews)
  const capped = orders.length >= LOAD_LIMIT
  const published = products.filter((p) => p.published).length
  const stats = [
    { label: 'Total Products', value: products.length, hint: `${published} published`, icon: Package, tone: 'bg-blue-100 text-blue-700', to: '/admin/products' },
    { label: 'Total Orders', value: capped ? `${LOAD_LIMIT}+` : orders.length, hint: capped ? `Showing the latest ${LOAD_LIMIT}` : 'All time', icon: ShoppingBag, tone: 'bg-indigo-100 text-indigo-700', to: '/admin/orders' },
    { label: 'Pending Orders', value: pending, hint: pending ? 'Waiting for confirmation' : 'Nothing waiting', icon: Clock, tone: 'bg-amber-100 text-amber-700', to: '/admin/orders' },
    { label: 'Total Revenue', value: revenue.count ? formatPrice(revenue.total) : '—',
      hint: revenue.count ? `${formatPrice(revenue.paid)} marked paid${capped ? ` · latest ${LOAD_LIMIT} orders` : ''}` : 'No sales data yet', icon: IndianRupee, tone: 'bg-emerald-100 text-emerald-700', to: '/admin/orders' },
    { label: 'Low Stock Products', value: low.length, hint: out ? `${out} out of stock` : 'None out of stock', icon: AlertTriangle, tone: 'bg-red-100 text-red-700', to: '/admin/inventory' },
    { label: 'Total Reviews', value: reviews.length >= LOAD_LIMIT ? `${LOAD_LIMIT}+` : reviews.length, hint: rating ? `${rating.toFixed(1)} ★ average rating` : 'No ratings yet', icon: Star, tone: 'bg-yellow-100 text-yellow-700', to: '/admin/reviews' },
  ]
  const more = [
    ['Completed orders', orders.filter((o) => o.statusValue === 'delivered').length, CheckCircle2, '/admin/orders'],
    ['Customers', customers, Users, null],
    ['New bookings', bookings.filter((b) => b.status === 'new').length, CalendarCheck, '/admin/bookings'],
  ]
  return (
    <div className="page-in space-y-5">
      <PageHeader title="Dashboard" subtitle="Overview of your shop. Revenue is the value of orders that are not cancelled or refunded.">
        {refreshButton}
        <Link to="/admin/products?new=1" className="btn btn-primary"><Plus size={16} /> Add Product</Link>
      </PageHeader>
      <StockSummary />
      <Link to="/admin/stock" className="inline-block text-sm font-semibold text-brand underline">Add new stock and see purchase prices</Link>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">{stats.map((s) => <StatCard key={s.label} {...s} />)}</div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-slate-200/70 bg-white px-4 py-3 text-sm shadow-card">
        {more.map(([l, v, Icon, to]) => {
          const body = <><Icon size={16} className="text-slate-500" /><span className="text-slate-500">{l}</span><b className="text-navy">{v}</b></>
          return to ? <Link key={l} to={to} className="-my-1 flex items-center gap-2 py-1 hover:underline">{body}</Link> : <span key={l} className="flex items-center gap-2">{body}</span>
        })}
        <span className="flex flex-wrap gap-4 font-semibold text-brand lg:ml-auto">
          <Link to="/admin/inventory" className="-my-1 flex items-center gap-1.5 py-1 hover:underline"><Boxes size={15} /> Update stock</Link>
          <Link to="/admin/banners" className="-my-1 flex items-center gap-1.5 py-1 hover:underline"><Image size={15} /> Banners</Link>
        </span>
      </div>
      <div className="grid gap-5 xl:grid-cols-3"><SalesChart orders={orders} className="xl:col-span-2" /><OrdersChart orders={orders} /></div>
      <div className="grid gap-5 xl:grid-cols-3"><RecentOrders orders={orders} className="xl:col-span-2" /><RecentActivity activity={activity} /></div>
      <div className="grid gap-5 lg:grid-cols-2"><TopSelling products={products} /><LowStock products={products} /></div>
    </div>
  )
}
