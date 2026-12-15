import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Search, User, Heart, ShoppingCart, Menu, X, Smartphone } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'

const links = [
  { to: '/', label: 'Home' },
  { to: '/products', label: 'All Products' },
  { to: '/categories', label: 'Categories' },
  { to: '/services', label: 'Services' },
  { to: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const { cartCount, wishlist, setCartOpen } = useShop()
  const { user } = useAuth()
  const { settings } = useSettings()
  const [first, ...rest] = settings.shopName.split(' ')

  const search = (e) => {
    e.preventDefault()
    nav(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products')
    setOpen(false)
  }
  const badge = (n) => n > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-navy">{n}</span>
  const cls = ({ isActive }) => `text-sm font-medium transition hover:text-accent ${isActive ? 'text-accent' : 'text-white/90'}`

  return (
    <header className="sticky top-0 z-40 bg-navy shadow-md">
      <div className="container-x flex items-center gap-3 py-3">
        <button className="text-white lg:hidden" aria-label="Toggle menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        <Link to="/" className="flex items-center gap-2 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand"><Smartphone size={20} /></span>
          <span className="text-lg font-extrabold tracking-tight">{first} <span className="text-accent">{rest.join(' ')}</span></span>
        </Link>
        <nav className="ml-6 hidden items-center gap-6 lg:flex">
          {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} className={cls}>{l.label}</NavLink>)}
        </nav>
        <form onSubmit={search} className="ml-auto hidden max-w-md flex-1 md:flex" role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chargers, earbuds, cables…" aria-label="Search products"
            className="w-full rounded-l-lg border-0 bg-white px-4 py-2 text-sm outline-none" />
          <button className="rounded-r-lg bg-accent px-4 text-navy" aria-label="Search"><Search size={18} /></button>
        </form>
        <div className="ml-auto flex items-center gap-4 text-white md:ml-0">
          <Link to={user ? '/account' : '/login'} aria-label={user ? 'My account' : 'Log in or sign up'} title={user ? 'My account' : 'Log in / Sign up'}><User size={22} /></Link>
          <Link aria-label="Wishlist" title="Wishlist" className="relative" to="/wishlist"><Heart size={22} />{badge(wishlist.length)}</Link>
          <button aria-label="Cart" className="relative" onClick={() => setCartOpen(true)}><ShoppingCart size={22} />{badge(cartCount)}</button>
        </div>
      </div>
      <form onSubmit={search} className="container-x flex pb-3 md:hidden" role="search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" aria-label="Search products" className="w-full rounded-l-lg bg-white px-4 py-2 text-sm outline-none" />
        <button className="rounded-r-lg bg-accent px-4 text-navy" aria-label="Search"><Search size={18} /></button>
      </form>
      {open && (
        <nav className="border-t border-white/10 bg-navy lg:hidden">
          <div className="container-x flex flex-col py-2">
            {[...links, ...(user ? [{ to: '/orders', label: 'My Orders' }] : []), { to: '/wishlist', label: 'Wishlist' }].map((l) => <NavLink key={l.to} to={l.to} end={l.to === '/'} onClick={() => setOpen(false)} className={(s) => `py-3 ${cls(s)}`}>{l.label}</NavLink>)}
          </div>
        </nav>
      )}
    </header>
  )
}
