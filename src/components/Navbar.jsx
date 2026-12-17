import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { User, Heart, ShoppingCart, Menu, X, Smartphone, ChevronDown, Phone, Package } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { useCategories } from '../hooks/useCatalog.js'
import { getIcon } from '../lib/icons.js'
import AnnouncementBar from './AnnouncementBar.jsx'
import SearchBox from './SearchBox.jsx'
import { trapTab } from '../lib/focusTrap.js'

// Returns a number that changes only when `value` goes UP, used as a key to replay a short "bump" on the icon.
function useBump(value) {
  const prev = useRef(value)
  const [n, setN] = useState(0)
  useEffect(() => { if (value > prev.current) setN((x) => x + 1); prev.current = value }, [value])
  return n
}

const links = [
  { to: '/', label: 'Home' },
  { to: '/products', label: 'All Products' },
  { to: '/services', label: 'Services' },
  { to: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [mega, setMega] = useState(false)
  const [mobCats, setMobCats] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const megaRef = useRef(null)
  const menuBtn = useRef(null)
  const drawer = useRef(null)
  const { pathname } = useLocation()
  const { cartCount, wishlist, setCartOpen } = useShop()
  const { user } = useAuth()
  const { settings } = useSettings()
  const { categories } = useCategories()
  const [first, ...rest] = settings.shopName.split(' ')
  const cartBump = useBump(cartCount), wishBump = useBump(wishlist.length)

  useEffect(() => { setOpen(false); setMega(false) }, [pathname])
  useEffect(() => { const h = () => setScrolled(window.scrollY > 8); h(); window.addEventListener('scroll', h, { passive: true }); return () => window.removeEventListener('scroll', h) }, [])
  useEffect(() => {
    const h = (e) => { if (megaRef.current && !megaRef.current.contains(e.target)) setMega(false) }
    const k = (e) => { if (e.key === 'Escape') { setMega(false); setOpen(false) } }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [])
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [open])
  // mobile menu is a dialog: focus moves into it, Tab stays inside, and focus returns to the menu button when it closes
  useEffect(() => {
    if (!open) return
    const btn = menuBtn.current
    drawer.current?.querySelector('[data-autofocus]')?.focus({ preventScroll: true })
    const k = (e) => trapTab(e, drawer.current)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('keydown', k); btn?.focus({ preventScroll: true }) }
  }, [open])

  const badge = (n) => n > 0 && <m.span key={n} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-navy">{n > 99 ? '99+' : n}</m.span>
  const cls = ({ isActive }) => `nav-link text-sm font-medium transition-colors hover:text-accent ${isActive ? 'active text-accent' : 'text-white/90'}`
  const iconLabel = '-m-2 flex flex-col items-center gap-0.5 p-2 text-white'

  return (
    <>
      <AnnouncementBar />
      <header className={`sticky top-0 z-40 bg-navy transition-shadow duration-300 ${scrolled ? 'shadow-lg shadow-black/25' : 'shadow-md'}`}>
        <div className="container-x flex items-center gap-3 py-2.5 lg:gap-5">
          <button ref={menuBtn} className="icon-btn -ml-2 p-2 text-white lg:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={24} /></button>
          <Link to="/" className="group flex shrink-0 items-center gap-2 text-white" aria-label={`${settings.shopName} home`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-blue-700 shadow-md shadow-brand/30 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105"><Smartphone size={20} /></span>
            <span className="leading-none">
              <span className="block text-lg font-extrabold tracking-tight">{first} <span className="text-accent">{rest.join(' ')}</span></span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-white/60 xl:block">Accessories · Repair · Digital</span>
            </span>
          </Link>
          <SearchBox className="ml-auto hidden min-w-0 max-w-xl flex-1 md:block lg:mx-4" />
          <div className="ml-auto flex shrink-0 items-center gap-4 sm:gap-5 md:ml-0">
            <Link className={`icon-btn ${iconLabel}`} to={user ? '/account' : '/login'} aria-label={user ? 'My account' : 'Log in or sign up'}>
              <User size={22} /><span className="hidden text-[11px] font-medium lg:block">{user ? 'Account' : 'Login'}</span>
            </Link>
            <Link aria-label="Wishlist" className={`icon-btn relative ${iconLabel}`} to="/wishlist">
              <span key={`w${wishBump}`} className={`relative ${wishBump ? 'icon-bump' : ''}`}><Heart size={22} />{badge(wishlist.length)}</span><span className="hidden text-[11px] font-medium lg:block">Wishlist</span>
            </Link>
            <button aria-label="Cart" className={`icon-btn relative ${iconLabel}`} onClick={() => setCartOpen(true)}>
              <span key={`c${cartBump}`} className={`relative ${cartBump ? 'icon-bump' : ''}`} data-testid="cart-icon"><ShoppingCart size={22} />{badge(cartCount)}</span><span className="hidden text-[11px] font-medium lg:block">Cart</span>
            </button>
          </div>
        </div>
        <div className="container-x pb-2.5 md:hidden"><SearchBox placeholder="Search products…" /></div>

        {/* desktop category strip */}
        <div className="hidden border-t border-white/10 bg-navy/95 lg:block">
          <nav className="container-x flex items-center gap-6 py-2" aria-label="Main">
            <div ref={megaRef} className="relative">
              <button onClick={() => setMega(!mega)} aria-expanded={mega} aria-haspopup="true" className="flex items-center gap-2 rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-500">
                <Menu size={16} /> Categories <ChevronDown size={14} className={`transition-transform ${mega ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {mega && (
                  <m.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full z-50 mt-3 w-[34rem] rounded-xl bg-white p-3 shadow-lift ring-1 ring-slate-200">
                    {categories.length === 0 ? <p className="p-4 text-sm text-slate-500">Categories are being added.</p> : (
                      <ul className="grid grid-cols-2 gap-1">
                        {categories.map((c) => { const I = getIcon(c.icon); return (
                          <li key={c.id}><Link to={`/products?category=${c.slug}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-blue-50 hover:text-brand">
                            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand/10 text-brand"><I size={16} /></span>{c.name}</Link></li>) })}
                      </ul>
                    )}
                    <Link to="/categories" className="mt-2 block rounded-lg bg-slate-50 px-3 py-2 text-center text-sm font-semibold text-brand hover:bg-blue-50">Browse all categories</Link>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={cls}>{l.label}</NavLink>)}
            <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-5 overflow-x-auto">
              {categories.slice(0, 6).map((c) => <Link key={c.id} to={`/products?category=${c.slug}`} className="shrink-0 whitespace-nowrap text-sm text-white/70 transition-colors hover:text-accent">{c.name}</Link>)}
            </div>
            {settings.phone && <a href={`tel:${settings.phone}`} className="ml-auto flex shrink-0 items-center gap-1.5 text-sm font-medium text-white/80 hover:text-accent"><Phone size={15} />{settings.phone}</a>}
          </nav>
        </div>
      </header>

      {/* mobile / tablet drawer */}
      <AnimatePresence>
        {open && (
          <div ref={drawer} role="dialog" aria-modal="true" aria-label="Site menu" className="fixed inset-0 z-50 lg:hidden">
            <m.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <m.nav aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-white shadow-2xl" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <div className="flex items-center justify-between bg-navy px-4 py-4 text-white">
                <div>
                  <p className="font-extrabold">{first} <span className="text-accent">{rest.join(' ')}</span></p>
                  <p className="text-xs text-white/70">{user ? 'Signed in' : 'Welcome, guest'}</p>
                </div>
                <button data-autofocus aria-label="Close menu" onClick={() => setOpen(false)} className="-mr-1.5 rounded-lg p-2 hover:bg-white/10"><X size={22} /></button>
              </div>
              <div className="flex-1 overflow-y-auto py-2 text-ink">
                {!user && <div className="grid grid-cols-2 gap-2 px-4 pb-3 pt-2"><Link to="/login" className="btn btn-primary">Log in</Link><Link to="/signup" className="btn btn-outline">Sign up</Link></div>}
                {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={({ isActive }) => `block px-5 py-3 text-sm font-medium ${isActive ? 'bg-blue-50 text-brand' : 'hover:bg-slate-50'}`}>{l.label}</NavLink>)}
                <button onClick={() => setMobCats(!mobCats)} aria-expanded={mobCats} className="flex w-full items-center justify-between px-5 py-3 text-sm font-medium hover:bg-slate-50">
                  <span className="flex items-center gap-2"><Package size={16} className="text-brand" /> Shop by Category</span><ChevronDown size={16} className={`transition-transform ${mobCats ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {mobCats && (
                    <m.div key="mobcats" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }} className="overflow-hidden bg-slate-50">
                      <div className="py-1">
                        {categories.map((c) => <Link key={c.id} to={`/products?category=${c.slug}`} className="block px-9 py-2.5 text-sm text-slate-700 hover:text-brand">{c.name}</Link>)}
                        <Link to="/categories" className="block px-9 py-2.5 text-sm font-semibold text-brand">View all categories</Link>
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
                <div className="my-2 border-t border-slate-100" />
                {user && <NavLink to="/orders" className="block px-5 py-3 text-sm font-medium hover:bg-slate-50">My Orders</NavLink>}
                <NavLink to="/wishlist" className="flex items-center justify-between px-5 py-3 text-sm font-medium hover:bg-slate-50">Wishlist {wishlist.length > 0 && <span className="rounded-full bg-accent px-2 text-xs font-bold text-navy">{wishlist.length}</span>}</NavLink>
                {user && <NavLink to="/account" className="block px-5 py-3 text-sm font-medium hover:bg-slate-50">My Account</NavLink>}
                {settings.phone && <a href={`tel:${settings.phone}`} className="flex items-center gap-2 px-5 py-3 text-sm font-medium text-brand"><Phone size={16} /> Call {settings.phone}</a>}
              </div>
            </m.nav>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
