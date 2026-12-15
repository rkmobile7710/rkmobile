import { useState } from 'react'
import { useSeo } from '../../hooks/useSeo.js'
import { NavLink, Navigate, Outlet, useNavigate, Link } from 'react-router-dom'
import { LayoutDashboard, Package, Tags, ShoppingBag, Star, Boxes, Image, Settings, Menu, LogOut, ExternalLink, X, CalendarCheck } from 'lucide-react'
import { LOW_STOCK } from '../../lib/constants.js'
import { AdminProvider, useAdmin } from '../context/AdminContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const nav = [
  ['/admin/dashboard', 'Dashboard', LayoutDashboard], ['/admin/products', 'Products', Package], ['/admin/categories', 'Categories', Tags],
  ['/admin/orders', 'Orders', ShoppingBag], ['/admin/reviews', 'Reviews', Star], ['/admin/inventory', 'Inventory', Boxes], ['/admin/bookings', 'Bookings', CalendarCheck],
  ['/admin/banners', 'Banners', Image], ['/admin/settings', 'Settings', Settings],
]

function AdminToast() {
  const { toast } = useAdmin()
  if (!toast) return null
  return <div key={toast.k} role="status" className={`fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-lg ${toast.type === 'err' ? 'bg-red-600' : 'bg-navy'}`}>{toast.msg}</div>
}

function Shell() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { settings, loading, loadError, orders, bookings, products } = useAdmin()
  const badges = {
    '/admin/orders': orders.filter((o) => o.status === 'Pending').length,
    '/admin/bookings': bookings.filter((b) => b.status === 'new').length,
    '/admin/inventory': products.filter((p) => p.stock <= LOW_STOCK).length,
  }
  const { signOut, profile, user } = useAuth()
  const logout = async () => { await signOut(); navigate('/admin/login') }
  const who = profile?.full_name || user?.email || 'Admin'
  const Sidebar = (
    <div className="flex h-full flex-col bg-navy text-slate-300">
      <div className="flex items-center justify-between px-5 py-5"><span className="text-lg font-extrabold text-white">RK <span className="text-accent">ADMIN</span></span>
        <button className="lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button></div>
      <nav className="flex-1 space-y-1 px-3">
        {nav.map(([to, label, I]) => (
          <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand text-white' : 'hover:bg-white/10'}`}><I size={18} />{label}{badges[to] > 0 && <span aria-label={`${badges[to]} need attention`} className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${to === '/admin/inventory' ? 'bg-red-500 text-white' : 'bg-accent text-navy'}`}>{badges[to]}</span>}</NavLink>))}
      </nav>
      <Link to="/" target="_blank" className="m-3 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm hover:bg-white/10"><ExternalLink size={16} /> View Website</Link>
    </div>
  )
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">{Sidebar}</aside>
      {open && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} /><div className="absolute inset-y-0 left-0 w-64">{Sidebar}</div></div>}
      <div className="min-w-0 flex-1 lg:pl-60">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white px-4 py-3">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
          <p className="font-semibold text-navy">{settings.shopName}</p>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold text-navy">{who}</p><p className="text-xs text-slate-500">Administrator</p></div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-bold text-white">{who[0].toUpperCase()}</span>
            <button onClick={logout} className="btn btn-outline !px-3" aria-label="Log out"><LogOut size={16} /><span className="hidden sm:inline">Logout</span></button>
          </div>
        </header>
        <main className="p-4 sm:p-6">
          {loadError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load data: {loadError}</p>}
          {loading ? <div className="space-y-3"><div className="h-24 animate-pulse rounded-xl bg-slate-200" /><div className="h-64 animate-pulse rounded-xl bg-slate-200" /></div> : <Outlet />}
        </main>
      </div>
      <AdminToast />
    </div>
  )
}

export default function AdminLayout() {
  useSeo({ title: 'Admin', noindex: true })
  const { loading, user, isAdmin } = useAuth()
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-surface text-sm text-slate-500">Checking access…</div>
  // UX guard only. The database refuses every admin read/write for non-admins regardless (RLS + is_admin()).
  if (!user || !isAdmin) return <Navigate to="/admin/login" replace />
  return <AdminProvider><Shell /></AdminProvider>
}
