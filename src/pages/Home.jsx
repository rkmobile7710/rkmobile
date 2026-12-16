import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, MapPin, Clock, Star, Sparkles, Flame, Tag, Headphones, Wrench, Printer, ShieldCheck, Quote, LayoutGrid, Camera, Phone } from 'lucide-react'
import Hero from '../components/Hero.jsx'
import SectionHeader from '../components/SectionHeader.jsx'
import CategoryTile from '../components/CategoryTile.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import BookingModal from '../components/BookingModal.jsx'
import Stars from '../components/Stars.jsx'
import Gallery from '../components/Gallery.jsx'
import { EmptyState } from '../components/States.jsx'
import { useHomeProducts, useCategories, useTestimonials } from '../hooks/useCatalog.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { services, whyUs } from '../data/content.js'
import { getIcon } from '../lib/icons.js'

const Section = ({ children, className = '', id }) => <section id={id} className={`container-x section-anchor mt-12 sm:mt-14 ${className}`}>{children}</section>
import { useSeo } from '../hooks/useSeo.js'
import { localBusinessLd } from '../lib/seo.js'

export default function Home() {
  const { sections, loading, error } = useHomeProducts()
  const { categories } = useCategories()
  const { testimonials } = useTestimonials()
  const { settings, waLink } = useSettings()
  const [booking, setBooking] = useState(null)

  const { featured = [], bestSellers = [], newest = [], offers = [], accessories = [] } = sections || {}
  const ld = useMemo(() => localBusinessLd(settings, window.location.origin, `${window.location.origin}/favicon.svg`), [settings])
  useSeo({ jsonLd: ld })
  const wa = waLink(`Hello ${settings.shopName}, I have a question.`)
  const noProducts = !loading && !error && newest.length === 0

  const productSection = (id, title, list, to, extra = {}) => (loading || list.length > 0) && (
    <Section id={id}>
      <SectionHeader title={title} subtitle={extra.subtitle} to={to} icon={extra.icon} />
      <ProductGrid products={list} loading={loading} />
    </Section>
  )

  // Shop Gallery: only real uploaded photos (category and product images). Hidden until there are enough of them.
  const gallery = useMemo(() => {
    const seen = new Set(), out = []
    const add = (url, alt) => { if (url && !seen.has(url)) { seen.add(url); out.push({ url, alt }) } }
    categories.forEach((c) => add(c.image?.url, c.name))
    ;[...featured, ...newest, ...bestSellers, ...offers, ...accessories].forEach((p) => add(p.images?.[0]?.url, p.name))
    return out.slice(0, 7)
  }, [categories, featured, newest, bestSellers, offers, accessories])

  return (
    <>
      <Hero />
      {categories.length > 0 && (
        <Section id="categories">
          <SectionHeader title="Shop by Category" subtitle="Find exactly what you need" to="/categories" icon={LayoutGrid} />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
            {categories.map((c) => <CategoryTile key={c.id} cat={c} />)}
          </div>
        </Section>
      )}
      {error && <Section><EmptyState title="Could not load products" text="Please check your internet connection and refresh the page." /></Section>}
      {noProducts && <Section><EmptyState title="Products are being added" text="Our online catalogue is coming together. Visit the shop or contact us for what you need." /></Section>}
      {productSection('featured', 'Featured Products', featured, '/products', { icon: Star, subtitle: 'Hand-picked by the shop' })}
      {productSection('best-sellers', 'Best Sellers', bestSellers, '/products?sort=popular', { icon: Flame, subtitle: 'What customers buy most' })}
      {productSection('new-arrivals', 'New Arrivals', newest, '/products?sort=newest', { icon: Sparkles, subtitle: 'Just added to the store' })}
      {offers.length > 0 && (
        <Section id="offers" className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-amber-100 px-4 py-8 ring-1 ring-amber-200/60 sm:px-8">
          <SectionHeader title="Special Offers" subtitle="Selected products at reduced prices" to="/products?sort=discount" icon={Tag} />
          <ProductGrid products={offers} loading={false} />
        </Section>
      )}
      {productSection('accessories', 'Mobile Accessories', accessories, '/products', { icon: Headphones, subtitle: 'Chargers, cables, earbuds, covers and more' })}

      <Section id="repair-services" className="overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-slate-900 to-blue-900 px-4 py-8 sm:px-8">
        <SectionHeader title="Mobile Repair Services" subtitle="Hardware repair and lamination in store" to="/services" icon={Wrench} light />
        <div className="grid gap-4 sm:grid-cols-2">{services.slice(0, 2).map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} compact />)}</div>
      </Section>
      <Section id="digital-services">
        <SectionHeader title="Printing & Digital Services" subtitle="Cards, photos and online forms" to="/services" icon={Printer} />
        <div className="grid gap-4 sm:grid-cols-3">{services.slice(3).map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} compact />)}</div>
      </Section>

      <Section id="why-us">
        <SectionHeader title={`Why Choose ${settings.shopName}?`} icon={ShieldCheck} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {whyUs.map((w) => { const I = getIcon(w.icon); return (
            <div key={w.title} className="card-lift group rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-blue-700 text-white shadow-md shadow-brand/30 transition group-hover:scale-110"><I size={22} /></span>
              <h3 className="mt-4 font-bold text-navy">{w.title}</h3><p className="mt-1 text-sm text-slate-600">{w.text}</p>
            </div>) })}
        </div>
      </Section>

      {testimonials.length > 0 && (
        <Section id="testimonials">
          <SectionHeader title="Customer Testimonials" subtitle="Approved reviews from real customers" icon={Quote} />
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="card-lift relative flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
                <Quote size={32} className="absolute right-5 top-5 text-brand/10" aria-hidden="true" />
                <Stars rating={t.rating} size={16} />
                <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{t.text}</blockquote>
                <figcaption className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{(t.name || '?').charAt(0).toUpperCase()}</span>
                  <span className="text-sm font-semibold text-navy">{t.name}{t.verified && <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-medium text-green-700">Verified purchase</span>}</span>
                </figcaption>
              </figure>))}
          </div>
        </Section>
      )}

      {gallery.length >= 4 && (
        <Section id="gallery">
          <SectionHeader title="Shop Gallery" subtitle="A look at what we stock" to="/products" linkText="Browse store" icon={Camera} />
          <Gallery images={gallery} />
        </Section>
      )}

      <Section id="contact-cta">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-blue-900 p-6 text-white sm:p-10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-2 md:items-center">
            <div>
              <h2 className="text-2xl font-bold">Visit or Contact Us</h2>
              <p className="mt-3 flex gap-2 text-sm text-slate-300"><MapPin size={16} className="mt-0.5 shrink-0 text-accent" />{settings.address}</p>
              <p className="mt-2 flex gap-2 text-sm text-slate-300"><Clock size={16} className="mt-0.5 shrink-0 text-accent" />{settings.hours}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 md:justify-end">
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-green-500 text-white hover:bg-green-600"><MessageCircle size={16} /> WhatsApp Us</a>}
              {settings.phone && <a href={`tel:${settings.phone}`} className="btn border border-white/30 text-white hover:bg-white/10"><Phone size={16} /> Call</a>}
              {settings.mapsUrl && <a href={settings.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn border border-white/30 text-white hover:bg-white/10"><MapPin size={16} /> Directions</a>}
              <Link to="/contact" className="btn btn-accent">Contact Page</Link>
            </div>
          </div>
        </div>
      </Section>
      {booking && <BookingModal service={booking} onClose={() => setBooking(null)} />}
    </>
  )
}
