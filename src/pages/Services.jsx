import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Phone, MapPin, Clock, ArrowRight, Wrench, Printer, FileText, LayoutGrid } from 'lucide-react'
import ServiceCard from '../components/ServiceCard.jsx'
import BookingModal from '../components/BookingModal.jsx'
import ServiceDetailsModal from '../components/ServiceDetailsModal.jsx'
import { services, serviceGroups } from '../data/content.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useSeo } from '../hooks/useSeo.js'
import { isValidWhatsapp, safeHttpUrl } from '../lib/utils.js'

const GROUP_ICON = { all: LayoutGrid, mobile: Wrench, print: Printer, digital: FileText }

export default function Services() {
  useSeo({ title: 'Services', description: 'Mobile repair, software and unlocking, printing and photocopy, online forms and other digital services at RK MOBILE, Ghazipur.' })
  const { settings, waLink, hasWhatsapp } = useSettings()
  const [booking, setBooking] = useState(null)
  const [details, setDetails] = useState(null)
  const [group, setGroup] = useState('all')
  const list = useMemo(() => (group === 'all' ? services : services.filter((s) => s.group === group)), [group])
  const wa = hasWhatsapp && isValidWhatsapp(settings.whatsapp) ? waLink(`Hello ${settings.shopName}, I want to know about your services.`) : null
  const maps = safeHttpUrl(settings.mapsUrl)
  const bookFromDetails = (s) => { setDetails(null); setBooking(s) }

  return (
    <div className="container-x py-6">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-slate-900 to-blue-900 px-5 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full bg-brand/30 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{settings.shopName}</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Our Services</h1>
          <p className="mt-2 text-white/75">Repair, printing and digital services at {settings.shopName}, Ghazipur.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => setBooking(services[0])} className="btn btn-accent" data-testid="hero-book"><Wrench size={16} /> Book a repair</button>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-green-700 text-white hover:bg-green-800"><MessageCircle size={16} /> Ask on WhatsApp</a>}
          </div>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter services">
        {serviceGroups.map(([id, label]) => {
          const I = GROUP_ICON[id], n = id === 'all' ? services.length : services.filter((s) => s.group === id).length
          return (
            <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)} data-testid={`svc-filter-${id}`}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${group === id ? 'border-brand bg-brand text-white shadow-md shadow-brand/25' : 'border-slate-200 bg-white text-slate-600 hover:border-brand hover:text-brand'}`}>
              <I size={15} /> {label} <span className={`rounded-full px-1.5 text-xs ${group === id ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{n}</span>
            </button>
          )
        })}
      </div>

      <div key={group} className="results-in mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="service-grid">
        {list.map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} onDetails={setDetails} />)}
      </div>

      <section className="mt-10 rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-8" aria-labelledby="how-h">
        <h2 id="how-h" className="text-xl font-bold text-navy">How booking works</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {[['Choose a service', 'Tap Book Now on any service above.'], ['Share your details', 'Your name, mobile number and, for repairs, your phone model.'], ['We contact you', 'The shop gets your request and calls or messages you.']].map(([t, d], i) => (
            <li key={t} className="flex gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-blue-700 font-bold text-white shadow-md shadow-brand/30">{i + 1}</span><div><p className="font-semibold text-navy">{t}</p><p className="text-sm text-slate-500">{d}</p></div></li>))}
        </ol>
      </section>

      <section className="mt-6 grid gap-4 rounded-3xl bg-gradient-to-br from-navy to-blue-900 p-6 text-white sm:p-8 md:grid-cols-[1fr_auto] md:items-center" aria-label="Visit the shop">
        <div className="space-y-2 text-sm text-slate-200">
          <h2 className="text-xl font-bold text-white">Prefer to talk first?</h2>
          {settings.address && <p className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-accent" />{settings.address}</p>}
          {settings.hours && <p className="flex gap-2"><Clock size={16} className="mt-0.5 shrink-0 text-accent" />{settings.hours}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          {settings.phone && <a href={`tel:+91${settings.phone}`} className="btn border border-white/30 text-white hover:bg-white/10"><Phone size={16} /> Call</a>}
          {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="btn border border-white/30 text-white hover:bg-white/10"><MapPin size={16} /> Directions</a>}
          <Link to="/contact" className="btn btn-accent">Contact page <ArrowRight size={16} /></Link>
        </div>
      </section>

      {details && <ServiceDetailsModal service={details} onClose={() => setDetails(null)} onBook={bookFromDetails} />}
      {booking && <BookingModal service={booking} onClose={() => setBooking(null)} />}
    </div>
  )
}
