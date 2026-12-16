import { useEffect, useRef, useState } from 'react'
import { useSeo } from '../../hooks/useSeo.js'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LOW_STOCK } from '../../lib/constants.js'
import { AdminProvider, useAdmin } from '../context/AdminContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import Sidebar from '../components/shell/Sidebar.jsx'
import TopBar from '../components/shell/TopBar.jsx'
import { attentionItems } from '../lib/stats.js'

const COLLAPSE_KEY = 'rk-admin-sidebar-collapsed'
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } }

function AdminToast() {
  const { toast } = useAdmin()
  if (!toast) return null
  return <div key={toast.k} role="status" className={`fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-lg ${toast.type === 'err' ? 'bg-red-600' : 'bg-navy'}`}>{toast.msg}</div>
}

function Shell() {
  const [open, setOpen] = useState(false)          // mobile drawer
  const [collapsed, setCollapsed] = useState(readCollapsed)   // desktop rail
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const drawer = useRef(null), page = useRef(null)
  const { settings, loading, loadError, orders, bookings, products } = useAdmin()
  const badges = {
    '/admin/orders': orders.filter((o) => o.status === 'Pending').length,
    '/admin/bookings': bookings.filter((b) => b.status === 'new').length,
    '/admin/inventory': products.filter((p) => p.stock <= LOW_STOCK).length,
  }
  const { signOut, profile, user } = useAuth()
  const logout = async () => { await signOut(); navigate('/admin/login') }
  const who = profile?.full_name || user?.email || 'Admin'
  const initial = who[0].toUpperCase()
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1') } catch { /* preference only */ } return !c })

  useEffect(() => setOpen(false), [pathname])
  // While the drawer is open: the page behind cannot be scrolled or focused, Escape closes it, and it closes on desktop widths.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement, behind = page.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'; behind.setAttribute('inert', '')
    drawer.current.querySelector('[data-autofocus]')?.focus()
    const key = (e) => e.key === 'Escape' && setOpen(false)
    const wide = window.matchMedia('(min-width: 1024px)')
    const resize = () => wide.matches && setOpen(false)
    window.addEventListener('keydown', key); wide.addEventListener('change', resize)
    return () => {
      document.body.style.overflow = overflow; behind.removeAttribute('inert')
      window.removeEventListener('keydown', key); wide.removeEventListener('change', resize)
      opener?.focus?.()
    }
  }, [open])

  const side = { badges, who, initial, onLogout: logout }
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block ${collapsed ? 'w-[76px]' : 'w-64'}`}><Sidebar {...side} collapsed={collapsed} /></aside>
      {open && <div ref={drawer} role="dialog" aria-modal="true" aria-label="Admin menu" className="fixed inset-0 z-40 lg:hidden">
        <div className="overlay-in absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
        <div className="drawer-in absolute inset-y-0 left-0 w-72 max-w-[85vw]"><Sidebar {...side} onClose={() => setOpen(false)} onNavigate={() => setOpen(false)} /></div></div>}
      <div ref={page} className={`min-w-0 flex-1 transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <TopBar shopName={settings.shopName} collapsed={collapsed} onToggle={toggle} onMenu={() => setOpen(true)}
          alerts={attentionItems({ orders, bookings, products })} who={who} initial={initial} email={user?.email} onLogout={logout} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6">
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
