import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, MapPin, Clock, PackageOpen } from 'lucide-react'
import Hero from '../components/Hero.jsx'
import SectionHeader from '../components/SectionHeader.jsx'
import CategoryTile from '../components/CategoryTile.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import BookingModal from '../components/BookingModal.jsx'
import Stars from '../components/Stars.jsx'
import { EmptyState } from '../components/States.jsx'
import { useHomeProducts, useCategories, useTestimonials } from '../hooks/useCatalog.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { services, whyUs } from '../data/content.js'
import { getIcon } from '../lib/icons.js'

const Section = ({ children, className = '' }) => <section className={`container-x mt-12 ${className}`}>{children}</section>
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

  const productSection = (title, list, to, extra = {}) => (loading || list.length > 0) && (
    <Section className={extra.className}>
      <SectionHeader title={title} subtitle={extra.subtitle} to={to} />
      <ProductGrid products={list} loading={loading} />
    </Section>
  )

  return (
    <>
      <Hero />
      {categories.length > 0 && (
        <Section>
          <SectionHeader title="Shop by Category" to="/categories" />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
            {categories.map((c) => <CategoryTile key={c.id} cat={c} />)}
          </div>
        </Section>
      )}
      {error && <Section><EmptyState title="Could not load products" text="Please check your internet connection and refresh the page." /></Section>}
      {noProducts && <Section><EmptyState title="Products are being added" text="Our online catalogue is coming together. Visit the shop or contact us for what you need." /></Section>}
      {productSection('Featured Products', featured, '/products')}
      {productSection('Best Sellers', bestSellers, '/products?sort=popular')}
      {productSection('New Arrivals', newest, '/products?sort=newest')}
      {offers.length > 0 && (
        <Section className="rounded-2xl bg-amber-50 py-8">
          <SectionHeader title="Special Offers" to="/products?sort=discount" />
          <ProductGrid products={offers} loading={false} />
        </Section>
      )}
      {productSection('Mobile Accessories Collection', accessories, '/products')}
      <Section>
        <SectionHeader title="Mobile Repairing Services" to="/services" />
        <div className="grid gap-4 sm:grid-cols-2">{services.slice(0, 2).map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} compact />)}</div>
      </Section>
      <Section>
        <SectionHeader title="Printing & Digital Services" to="/services" />
        <div className="grid gap-4 sm:grid-cols-3">{services.slice(3).map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} compact />)}</div>
      </Section>
      <Section>
        <SectionHeader title={`Why Choose ${settings.shopName}`} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {whyUs.map((w) => { const I = getIcon(w.icon); return (
            <div key={w.title} className="rounded-xl bg-white p-5 shadow-card">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-brand"><I size={22} /></span>
              <h3 className="mt-3 font-bold text-navy">{w.title}</h3><p className="mt-1 text-sm text-slate-600">{w.text}</p>
            </div>) })}
        </div>
      </Section>
      {testimonials.length > 0 && (
        <Section>
          <SectionHeader title="What Customers Say" />
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="rounded-xl bg-white p-5 shadow-card">
                <Stars rating={t.rating} size={16} />
                <blockquote className="mt-3 text-sm text-slate-600">{t.text}</blockquote>
                <figcaption className="mt-3 text-sm font-semibold text-navy">{t.name}
                  {t.verified && <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-medium text-green-700">Verified purchase</span>}</figcaption>
              </figure>))}
          </div>
        </Section>
      )}
      <Section>
        <div className="grid gap-6 rounded-2xl bg-navy p-6 text-white sm:p-10 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">Visit or Contact Us</h2>
            <p className="mt-3 flex gap-2 text-sm text-slate-300"><MapPin size={16} className="mt-0.5 shrink-0" />{settings.address}</p>
            <p className="mt-2 flex gap-2 text-sm text-slate-300"><Clock size={16} />{settings.hours}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-green-500 text-white hover:bg-green-600"><MessageCircle size={16} /> WhatsApp Us</a>}
            <Link to="/contact" className="btn btn-accent">Contact Page</Link>
          </div>
        </div>
      </Section>
      {booking && <BookingModal service={booking} onClose={() => setBooking(null)} />}
    </>
  )
}
