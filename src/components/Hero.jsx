import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, m } from 'framer-motion'
import { useBanners } from '../hooks/useCatalog.js'
import { useSettings } from '../context/SettingsContext.jsx'

const Cta = ({ to, children }) => /^https?:\/\//.test(to)
  ? <a href={to} target="_blank" rel="noopener noreferrer" className="btn btn-accent mt-6">{children}</a>
  : <Link to={to} className="btn btn-accent mt-6">{children}</Link>

// Banners are managed in /admin/banners. With none published, a plain welcome hero is shown.
export default function Hero() {
  const { banners, loading } = useBanners()
  const { settings } = useSettings()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5000)
    return () => clearInterval(t)
  }, [banners.length])
  const b = banners[i % Math.max(banners.length, 1)] || {
    id: 'default', title: `Welcome to ${settings.shopName}`, text: 'Mobile accessories, repair, printing and digital services in Ghazipur.',
    cta: 'Shop Now', link: '/products', image: null, tone: 'from-blue-600 via-blue-700 to-navy',
  }
  if (loading) return <section className="container-x pt-4"><div className="h-64 animate-pulse rounded-2xl bg-slate-200 sm:h-80" /></section>
  return (
    <section className="container-x pt-4">
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${b.tone}`}>
        {b.image && <img src={b.image.url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {b.image && <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />}
        <AnimatePresence mode="wait">
          <m.div key={b.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35 }}
            className="relative px-6 py-12 text-white sm:px-12 sm:py-20">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{settings.shopName}</span>
            <h1 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">{b.title}</h1>
            {b.text && <p className="mt-3 max-w-md text-white/85">{b.text}</p>}
            <Cta to={b.link}>{b.cta}</Cta>
          </m.div>
        </AnimatePresence>
        {banners.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {banners.map((x, n) => <button key={x.id} aria-label={`Banner ${n + 1}`} onClick={() => setI(n)} className={`h-2 rounded-full transition-all ${n === i ? 'w-6 bg-white' : 'w-2 bg-white/50'}`} />)}
          </div>
        )}
      </div>
    </section>
  )
}
