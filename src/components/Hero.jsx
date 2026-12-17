import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, m } from 'framer-motion'
import { ChevronLeft, ChevronRight, Pause, Play, Headphones, Tag, Sparkles, Wrench, ArrowRight } from 'lucide-react'
import { useBanners } from '../hooks/useCatalog.js'
import { useSettings } from '../context/SettingsContext.jsx'

// Used when the shop has not published banners in /admin/banners. Copy is generic: no prices, discounts or dates.
const defaults = (shop) => [
  { id: 'd-acc', eyebrow: 'Mobile Accessories', title: 'Chargers, cables, earbuds & more', text: 'Everything your phone needs, with honest help choosing the right one.', cta: 'Shop Accessories', link: '#accessories', fallback: '/products', tone: 'from-blue-600 via-blue-700 to-navy', Icon: Headphones },
  { id: 'd-new', eyebrow: 'New Arrivals', title: 'Fresh in store this week', text: 'See the latest products added to the catalogue.', cta: 'See New Arrivals', link: '#new-arrivals', fallback: '/products?sort=newest', tone: 'from-navy via-slate-800 to-blue-800', Icon: Sparkles },
  { id: 'd-off', eyebrow: 'Special Offers', title: 'Save on selected products', text: 'Browse items currently marked down by the shop.', cta: 'View Offers', link: '#offers', fallback: '/products?sort=discount', tone: 'from-amber-500 via-orange-600 to-rose-700', Icon: Tag },
  { id: 'd-rep', eyebrow: 'Repair Services', title: 'Phone repair, done in store', text: `Screen, battery, charging port and more at ${shop}.`, cta: 'Book a Repair', link: '#repair-services', fallback: '/services', tone: 'from-teal-600 via-cyan-700 to-navy', Icon: Wrench },
]

export default function Hero() {
  const { banners, loading } = useBanners()
  const { settings } = useSettings()
  const nav = useNavigate()
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [paused, setPaused] = useState(false)
  const [playing, setPlaying] = useState(true)
  const touch = useRef(null)

  // Banners from /admin/banners come first; the built-in slides fill in so the slider always has several promotions.
  const own = banners.map((b) => ({ ...b, eyebrow: settings.shopName, fallback: b.link }))
  const slides = own.length >= 3 ? own : [...own, ...defaults(settings.shopName)]
  const n = slides.length
  const go = useCallback((to, d) => { setDir(d); setI(((to % n) + n) % n) }, [n])
  useEffect(() => { if (i >= n) setI(0) }, [i, n])
  useEffect(() => {
    if (n < 2 || paused || !playing) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go(i + 1, 1), 5500)
    return () => clearTimeout(t)
  }, [i, n, paused, playing, go])

  if (loading) return <section className="container-x pt-4"><div className="h-64 animate-pulse rounded-2xl bg-slate-200 sm:h-96" /></section>

  const s = slides[i % n]
  const Icon = s.Icon
  const act = (e) => {
    const l = s.link || s.fallback || '/products'
    if (l.startsWith('#')) {
      e.preventDefault()
      const el = document.getElementById(l.slice(1))
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      else nav(s.fallback || '/products')
    }
  }
  const cta = 'btn btn-accent mt-6 !px-6 !py-3 shadow-lg shadow-black/20 hover:shadow-xl'
  const href = s.link || '/products'
  const Cta = /^https?:\/\//.test(href) ? <a href={href} target="_blank" rel="noopener noreferrer" className={cta}>{s.cta || 'Shop Now'} <ArrowRight size={16} /></a>
    : href.startsWith('#') ? <a href={href} onClick={act} className={cta}>{s.cta || 'Shop Now'} <ArrowRight size={16} /></a>
    : <Link to={href} className={cta}>{s.cta || 'Shop Now'} <ArrowRight size={16} /></Link>

  const arrow = 'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-navy shadow-lg transition hover:scale-110 hover:bg-white sm:flex'
  return (
    <section className="container-x pt-4" aria-roledescription="carousel" aria-label="Promotions"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1) }}>
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${s.tone} shadow-lift`}>
        {s.image && <img src={s.image.url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {s.image && <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent" />}
        <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative min-h-[18rem] sm:min-h-[24rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <m.div key={s.id} custom={dir} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`}
              initial={{ opacity: 0, x: 40 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * dir }} transition={{ duration: 0.4, ease: 'easeOut' }}
              className="flex min-h-[18rem] items-center px-6 py-10 pb-14 text-white sm:min-h-[24rem] sm:px-16">
              <div className="max-w-xl">
                <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">{s.eyebrow}</span>
                <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">{s.title}</h1>
                {s.text && <p className="mt-3 max-w-md text-sm text-white/85 sm:text-base">{s.text}</p>}
                {Cta}
              </div>
              {Icon && !s.image && <Icon aria-hidden="true" strokeWidth={1.2} className="ml-auto hidden h-52 w-52 text-white/20 lg:block" />}
            </m.div>
          </AnimatePresence>
        </div>
        {n > 1 && (
          <>
            <button aria-label="Previous slide" onClick={() => go(i - 1, -1)} className={`${arrow} left-3`}><ChevronLeft size={22} /></button>
            <button aria-label="Next slide" onClick={() => go(i + 1, 1)} className={`${arrow} right-3`}><ChevronRight size={22} /></button>
            <div className="absolute bottom-1.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5">
              {slides.map((x, k) => <button key={x.id} aria-label={`Go to slide ${k + 1}`} aria-current={k === i} onClick={() => go(k, k > i ? 1 : -1)} className={`group flex h-6 items-center justify-center ${k === i ? 'w-9' : 'w-6'}`}><span className={`h-2 rounded-full transition-all ${k === i ? 'w-7 bg-accent' : 'w-2 bg-white/50 group-hover:bg-white/80'}`} /></button>)}
              <button aria-label={playing ? 'Pause slideshow' : 'Play slideshow'} onClick={() => setPlaying(!playing)} className="ml-1 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30">{playing ? <Pause size={12} /> : <Play size={12} />}</button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
