import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, ChevronDown, ChevronRight, ExternalLink, UserCircle, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, ShoppingBag, CalendarCheck, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { NAV_ITEMS } from './nav.js'

// Button + floating panel. Closes on outside click, Escape and page change.
function Dropdown({ label, button, buttonClass, children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null), btn = useRef(null)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const down = (e) => !ref.current.contains(e.target) && setOpen(false)
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current.focus() } }
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={ref} className="relative" onBlur={(e) => e.relatedTarget && !ref.current.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={btn} type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass}>{button}</button>
      {open && <div role="region" aria-label={label} onClick={(e) => e.target.closest('a') && setOpen(false)}
        className="sheet-in fixed inset-x-3 top-[4.25rem] z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">{children}</div>}
    </div>
  )
}

const icons = { orders: [ShoppingBag, 'bg-amber-100 text-amber-700'], bookings: [CalendarCheck, 'bg-purple-100 text-purple-700'], out: [AlertTriangle, 'bg-red-100 text-red-700'], low: [AlertTriangle, 'bg-orange-100 text-orange-700'] }

export default function TopBar({ shopName, collapsed, onToggle, onMenu, alerts, who, initial, email, onLogout }) {
  const { pathname } = useLocation()
  const page = NAV_ITEMS.find(([to]) => pathname.startsWith(to))?.[1] || (pathname.startsWith('/admin/profile') ? 'My Profile' : 'Admin')
  const total = alerts.reduce((s, a) => s + a.count, 0)
  const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-navy'
  const item = 'flex items-center gap-3 px-4 py-2.5 text-sm font-medium hover:bg-slate-50'
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-slate-200 bg-white px-3 sm:px-5">
      <button className={`${icon} lg:hidden`} aria-label="Open menu" onClick={onMenu}><Menu size={22} /></button>
      <button className={`${icon} hidden lg:flex`} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={collapsed} onClick={onToggle}>
        {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}</button>
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-xs text-slate-500"><span className="truncate">{shopName}</span><ChevronRight size={12} className="shrink-0" /></p>
        <p className="truncate text-sm font-bold text-navy">{page}</p>
      </div>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Link to="/" target="_blank" className={`${icon} hidden sm:flex`} aria-label="Open website in new tab" title="View website"><ExternalLink size={18} /></Link>
        <Dropdown label={`Notifications${total ? `, ${total} need attention` : ''}`} buttonClass={`${icon} relative`}
          button={<><Bell size={20} />{total > 0 && <span data-testid="bell-count" className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white">{total > 99 ? '99+' : total}</span>}</>}>
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-navy">Notifications</p>
          {!alerts.length ? <p className="flex items-center gap-2 px-4 py-6 text-sm text-slate-500"><CheckCircle2 size={18} className="text-emerald-600" /> All caught up.</p> : (
            <ul className="max-h-[60vh] overflow-y-auto">{alerts.map((a) => { const [Icon, cls] = icons[a.key]; return (
              <li key={a.key} className="border-b border-slate-50 last:border-0"><Link to={a.to} className="flex gap-3 px-4 py-3 hover:bg-slate-50">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon size={16} /></span>
                <span><span className="block text-sm font-semibold text-navy">{a.title}</span><span className="block text-xs text-slate-500">{a.text}</span></span></Link></li>) })}</ul>)}
        </Dropdown>
        <Dropdown label="Account menu" buttonClass="flex items-center gap-2 rounded-xl p-1 transition hover:bg-slate-100 sm:pr-2"
          button={<><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-bold text-white">{initial}</span>
            <span className="hidden max-w-[10rem] text-left md:block"><span className="block truncate text-sm font-semibold text-navy">{who}</span><span className="block text-xs text-slate-500">Administrator</span></span>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block" /></>}>
          <div className="border-b border-slate-100 px-4 py-3"><p className="truncate text-sm font-bold text-navy">{who}</p>{email && <p className="truncate text-xs text-slate-500">{email}</p>}
            <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-brand">Administrator</span></div>
          <Link to="/admin/profile" className={item}><UserCircle size={16} /> My profile</Link>
          <Link to="/admin/settings" className={item}><Settings size={16} /> Shop settings</Link>
          <Link to="/" target="_blank" className={item}><ExternalLink size={16} /> View website</Link>
          <button onClick={onLogout} className={`${item} w-full border-t border-slate-100 text-red-600`}><LogOut size={16} /> Logout</button>
        </Dropdown>
      </div>
    </header>
  )
}
