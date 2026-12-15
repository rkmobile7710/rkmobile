import { Link } from 'react-router-dom'
import { Package, ShoppingBag, Clock, Users, IndianRupee, AlertTriangle, Plus, Boxes, Image, CheckCircle2, CalendarCheck } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Card, StatusBadge, Empty } from '../components/ui.jsx'
import { LOW_STOCK } from '../../lib/constants.js'
import { formatPrice } from '../../lib/utils.js'

const dayKey = (d) => new Date(d).toLocaleDateString('en-CA')       // YYYY-MM-DD in the viewer's timezone

function lastSevenDays(orders) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d })
  const totals = {}
  orders.filter((o) => o.status !== 'Cancelled').forEach((o) => { const k = dayKey(o.date); totals[k] = (totals[k] || 0) + o.total })
  return days.map((d) => ({ d: d.toLocaleDateString('en-IN', { weekday: 'short' }), v: totals[dayKey(d)] || 0 }))
}

export default function Dashboard() {
  const { products, orders, customers, bookings } = useAdmin()
  const revenue = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0)
  const low = products.filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock)
  const best = [...products].filter((p) => p.sold > 0).sort((a, b) => b.sold - a.sold).slice(0, 5)
  const weekly = lastSevenDays(orders)
  const max = Math.max(1, ...weekly.map((w) => w.v))
  const stats = [
    ['Total Products', products.length, Package, 'bg-blue-100 text-blue-700'], ['Total Orders', orders.length, ShoppingBag, 'bg-indigo-100 text-indigo-700'],
    ['Pending Orders', orders.filter((o) => o.status === 'Pending').length, Clock, 'bg-amber-100 text-amber-700'],
    ['Completed Orders', orders.filter((o) => o.status === 'Delivered').length, CheckCircle2, 'bg-emerald-100 text-emerald-700'],
    ['Total Customers', customers, Users, 'bg-teal-100 text-teal-700'], ['New Bookings', bookings.filter((b) => b.status === 'new').length, CalendarCheck, 'bg-purple-100 text-purple-700'],
    ['Revenue', formatPrice(revenue), IndianRupee, 'bg-green-100 text-green-700'], ['Low Stock', low.length, AlertTriangle, 'bg-red-100 text-red-700'],
  ]
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of your shop. Revenue counts all orders that are not cancelled." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-8">
        {stats.map(([l, v, I, c]) => (<Card key={l}><span className={`flex h-9 w-9 items-center justify-center rounded-lg ${c}`}><I size={18} /></span><p className="mt-3 text-xl font-bold text-navy">{v}</p><p className="text-xs text-slate-500">{l}</p></Card>))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/admin/products?new=1" className="btn btn-primary"><Plus size={16} /> Add Product</Link>
        <Link to="/admin/orders" className="btn btn-outline"><ShoppingBag size={16} /> View Orders</Link>
        <Link to="/admin/inventory" className="btn btn-outline"><Boxes size={16} /> Update Stock</Link>
        <Link to="/admin/bookings" className="btn btn-outline"><CalendarCheck size={16} /> Bookings</Link>
        <Link to="/admin/banners" className="btn btn-outline"><Image size={16} /> Banners</Link>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-bold text-navy">Sales Overview (last 7 days)</h2>
          <div className="flex h-44 items-end gap-3" role="img" aria-label="Bar chart of sales for the last 7 days">
            {weekly.map((w, i) => (<div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-slate-500">{w.v ? `₹${w.v >= 1000 ? (w.v / 1000).toFixed(1) + 'k' : w.v}` : ''}</span>
              <div className="w-full rounded-t bg-brand" style={{ height: `${Math.max((w.v / max) * 100, w.v ? 3 : 0.5)}%`, opacity: w.v ? 1 : 0.2 }} /><span className="text-xs text-slate-500">{w.d}</span></div>))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold text-navy">Low Stock Alerts</h2>
          {!low.length ? <p className="text-sm text-slate-500">{products.length ? 'All products are well stocked.' : 'No products yet.'}</p> : (
            <ul className="space-y-2 text-sm">{low.slice(0, 6).map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className={`font-semibold ${p.stock === 0 ? 'text-red-600' : 'text-orange-600'}`}>{p.stock === 0 ? 'Out' : p.stock}</span></li>)}</ul>)}
        </Card>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex justify-between"><h2 className="font-bold text-navy">Recent Orders</h2><Link to="/admin/orders" className="text-sm font-semibold text-brand">View all</Link></div>
          {!orders.length ? <Empty text="No orders yet." /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-sm"><tbody>
              {orders.slice(0, 5).map((o) => (
                <tr key={o.id} className="border-t"><td className="py-2 font-medium">{o.number}</td><td>{o.customer}</td><td>{formatPrice(o.total)}</td><td><StatusBadge s={o.status} /></td></tr>))}
            </tbody></table></div>)}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold text-navy">Best Selling Products</h2>
          {!best.length ? <p className="text-sm text-slate-500">Sales will show here once orders are confirmed.</p> : (
            <ol className="space-y-2 text-sm">{best.map((p) => <li key={p.id} className="flex justify-between gap-2"><span className="truncate">{p.name}</span><span className="font-semibold text-navy">{p.sold} sold</span></li>)}</ol>)}
        </Card>
      </div>
    </>
  )
}
