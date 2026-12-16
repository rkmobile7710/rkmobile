import { NavLink, Link } from 'react-router-dom'
import { ExternalLink, LogOut, X } from 'lucide-react'
import { NAV_GROUPS } from './nav.js'

// `collapsed` is the narrow icon-only desktop rail; the mobile drawer always shows the full version.
export default function Sidebar({ collapsed = false, badges, who, initial, onLogout, onNavigate, onClose }) {
  const row = `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${collapsed ? 'justify-center' : ''}`
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy to-[#0b1220] text-slate-300">
      <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-white/10 ${collapsed ? 'justify-center' : 'px-4'}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-sm font-extrabold text-white">RK</span>
        {!collapsed && <span className="text-base font-extrabold tracking-wide text-white">RK <span className="text-accent">ADMIN</span></span>}
        {onClose && <button data-autofocus className="ml-auto rounded-lg p-2 hover:bg-white/10" aria-label="Close menu" onClick={onClose}><X size={20} /></button>}
      </div>
      <nav aria-label="Admin" className="no-scrollbar flex-1 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map(([group, items]) => (
          <div key={group} className="mb-3">
            {collapsed ? <div className="mx-2 mb-2 border-t border-white/10" /> : <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{group}</p>}
            <div className="space-y-1">
              {items.map(([to, label, Icon]) => {
                const n = badges[to] || 0, red = to === '/admin/inventory'
                return (
                  <NavLink key={to} to={to} onClick={onNavigate} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined}
                    className={({ isActive }) => `relative ${row} ${isActive ? 'bg-brand text-white shadow-lg shadow-blue-900/40' : 'hover:bg-white/10 hover:text-white'}`}>
                    <Icon size={18} className="shrink-0" />{!collapsed && label}
                    {n > 0 && (collapsed
                      ? <span aria-hidden="true" className={`absolute right-2 top-1.5 h-2 w-2 rounded-full ${red ? 'bg-red-500' : 'bg-accent'}`} />
                      : <span aria-label={`${n} need attention`} className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${red ? 'bg-red-500 text-white' : 'bg-accent text-navy'}`}>{n}</span>)}
                  </NavLink>)
              })}
            </div>
          </div>))}
      </nav>
      <div className="shrink-0 space-y-1 border-t border-white/10 p-3">
        <Link to="/" target="_blank" title={collapsed ? 'View Website' : undefined} aria-label="View Website" className={`${row} hover:bg-white/10`}><ExternalLink size={18} />{!collapsed && 'View Website'}</Link>
        <div className={`flex items-center gap-3 rounded-xl bg-white/5 p-2 ${collapsed ? 'flex-col' : ''}`}>
          <span title={who} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-navy">{initial}</span>
          {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{who}</p><p className="text-xs text-slate-400">Administrator</p></div>}
          <button onClick={onLogout} aria-label="Log out" title="Log out" className="rounded-lg p-2 hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
        </div>
      </div>
    </div>
  )
}
