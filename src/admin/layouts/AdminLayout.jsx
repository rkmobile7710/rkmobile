import { useEffect, useRef, useState } from 'react'
import { trapTab } from '../../lib/focusTrap.js'
import { useSeo } from '../../hooks/useSeo.js'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LOW_STOCK } from '../../lib/constants.js'
import { AdminProvider, useAdmin } from '../context/AdminContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import Sidebar from '../components/shell/Sidebar.jsx'
import TopBar from '../components/shell/TopBar.jsx'
import { attentionItems } from '../lib/stats.js'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { Skeleton, TableSkeleton } from '../components/ui.jsx'

const COLLAPSE_KEY = 'rk-admin-sidebar-collapsed'
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } }

function AdminToast() {
  const { toast, dismissToast } = useAdmin()
  if (!toast) return null
  const err = toast.type === 'err', Icon = err ? AlertCircle : CheckCircle2
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex justify-center px-4">
      <div key={toast.k} role={err ? 'alert' : 'status'} className={`toast-in pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl py-3 pl-4 pr-2 text-sm font-medium text-white shadow-lift ${err ? 'bg-red-600' : 'bg-navy'}`}>
        <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{toast.msg}</span>
        <button type="button" aria-label="Dismiss message" onClick={dismissToast} className="shrink-0 rounded-md p-1 text-white/70 hover:bg-white/15 hover:text-white"><X size={14} /></button>
      </div>
    </div>
  )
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
    const key = (e) => { if (e.key === 'Escape') setOpen(false); else trapTab(e, drawer.current) }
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
          {loading ? <div role="status" aria-label="Loading" className="space-y-4"><Skeleton className="h-9 w-48" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div><TableSkeleton /></div> : <Outlet />}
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
