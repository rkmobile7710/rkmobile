import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X, Sparkles, Tag, Wrench, MapPin, MessageCircle } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'

const KEY = 'rk-announce-closed'
const read = () => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } }

// Rotating promo strip. Every message is generic or comes from shop settings; no prices, dates or discounts are invented.
export default function AnnouncementBar() {
  const { settings, waLink } = useSettings()
  const [closed, setClosed] = useState(read)
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const wa = waLink(`Hello ${settings.shopName}, I have a question.`)

  const msgs = [
    { icon: Sparkles, text: `Welcome to ${settings.shopName}: mobile accessories, repair & digital services`, to: '/products', cta: 'Shop now' },
    { icon: Sparkles, text: 'New arrivals added to the store', to: '/products?sort=newest', cta: 'See what’s new' },
    { icon: Tag, text: 'Special offers on selected products', to: '/products?sort=discount', cta: 'View offers' },
    { icon: Wrench, text: 'Mobile repair, lamination & printing services in store', to: '/services', cta: 'Book a service' },
    settings.address && { icon: MapPin, text: `Visit us: ${settings.address}${settings.hours ? ` · ${settings.hours}` : ''}`, to: '/contact', cta: 'Get directions' },
    wa && { icon: MessageCircle, text: 'Questions? Chat with us on WhatsApp', href: wa, cta: 'Chat now' },
  ].filter(Boolean)

  const n = msgs.length
  useEffect(() => {
    if (closed || paused || n < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % n), 4500)
    return () => clearInterval(t)
  }, [closed, paused, n])

  if (closed) return null
  const m = msgs[i % n]
  const Icon = m.icon
  const close = () => { setClosed(true); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }
  const go = (d) => setI((x) => (x + d + n) % n)
  const link = 'ml-2 shrink-0 py-1 font-semibold text-accent underline-offset-2 hover:underline'

  return (
    <div role="region" aria-label="Announcements" className="bg-gradient-to-r from-brand via-blue-700 to-navy text-white"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="container-x flex items-center gap-2 py-1.5 text-xs sm:text-sm">
        <button onClick={() => go(-1)} aria-label="Previous announcement" className="hidden rounded p-1 text-white/70 hover:bg-white/10 hover:text-white sm:block"><ChevronLeft size={16} /></button>
        <p key={i} aria-live="polite" className="ann-in flex min-w-0 flex-1 items-center justify-center gap-2 text-center">
          <Icon size={15} className="hidden shrink-0 text-accent sm:block" />
          <span className="line-clamp-2 sm:truncate">{m.text}</span>
          {m.href ? <a href={m.href} target="_blank" rel="noopener noreferrer" className={link}>{m.cta}</a> : <Link to={m.to} className={link}>{m.cta}</Link>}
        </p>
        <button onClick={() => go(1)} aria-label="Next announcement" className="hidden rounded p-1 text-white/70 hover:bg-white/10 hover:text-white sm:block"><ChevronRight size={16} /></button>
        <button onClick={close} aria-label="Dismiss announcements" className="-my-1 rounded p-2 text-white/70 hover:bg-white/10 hover:text-white"><X size={16} /></button>
      </div>
    </div>
  )
}
