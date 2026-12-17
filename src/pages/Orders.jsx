import { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBag, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { EmptyState } from '../components/States.jsx'
import { fetchMyOrders } from '../services/orders.js'
import { formatPrice, fmtDate } from '../lib/utils.js'
import { usePaged } from '../hooks/usePaged.js'
import Pagination from '../components/Pagination.jsx'
import { useSeo } from '../hooks/useSeo.js'

export default function Orders() {
  const { user, loading } = useAuth()
  const { settings } = useSettings()
  useSeo({ title: 'My Orders', noindex: true })
  const { data: orders, isLoading, error, refetch } = useQuery({ queryKey: ['my-orders', user?.id], queryFn: () => fetchMyOrders(user.id), enabled: !!user, staleTime: 15_000 })

  const pg = usePaged(orders || [], 10)
  if (loading) return <div className="container-x py-10"><div className="h-40 animate-pulse rounded-2xl bg-slate-200" /></div>
  if (!user) return <Navigate to="/login?next=/orders" replace />
  return (
    <div className="container-x py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">My Orders</h1>
        <Link to="/account" className="text-sm font-semibold text-brand">My profile</Link>
      </div>
      {isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200" />)}</div>
        : error ? <EmptyState title="Could not load your orders" text="Please check your connection and try again." action={<button className="btn btn-primary" onClick={() => refetch()}>Try again</button>} />
        : !orders.length ? <EmptyState title="No orders yet" text="When you place an order it will appear here." action={<Link to="/products" className="btn btn-primary">Start shopping</Link>} />
        : (
        <ul className="space-y-3">
          {pg.rows.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} data-testid="order-row" className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-card transition hover:shadow-lg">
                <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand sm:flex"><ShoppingBag size={20} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-mono font-bold text-navy">{o.number}</span><StatusBadge s={o.status} /></div>
                  <p className="mt-0.5 truncate text-sm text-slate-600">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
                  <p className="text-xs text-slate-500">{fmtDate(o.date)} · {o.payment}</p>
                </div>
                <div className="text-right"><p className="font-bold text-navy">{formatPrice(o.total)}</p></div>
                <ChevronRight size={18} className="text-slate-500" />
              </Link>
            </li>))}
        </ul>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
    </div>
  )
}
