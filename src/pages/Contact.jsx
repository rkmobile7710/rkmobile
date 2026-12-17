import { useState } from 'react'
import { MapPin, Clock, User, MessageCircle, ExternalLink, Phone, Copy, Check, Navigation, Wrench, Printer, ShoppingBag } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { useSeo } from '../hooks/useSeo.js'
import { safeHttpUrl, isValidWhatsapp } from '../lib/utils.js'

const Info = ({ icon: I, title, children, action }) => (
  <div className="hover-lift flex gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-100">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand/10 to-blue-100 text-brand"><I size={20} /></span>
    <div className="min-w-0 flex-1"><p className="font-semibold text-navy">{title}</p><div className="text-sm text-slate-600">{children}</div></div>
    {action}
  </div>
)

// Quick WhatsApp starters: only wording, no facts about the shop.
const QUICK = [
  ['Ask about a product', ShoppingBag, (n) => `Hello ${n}, I want to ask about a product.`],
  ['Mobile repair enquiry', Wrench, (n) => `Hello ${n}, I want to enquire about a mobile repair.`],
  ['Printing enquiry', Printer, (n) => `Hello ${n}, I want to enquire about printing services.`],
]

export default function Contact() {
  useSeo({ title: 'Contact Us', description: 'Visit, call or WhatsApp RK MOBILE in Ghazipur. Address, opening hours and map.' })
  const { notify } = useShop()
  const { settings: s, waLink, hasWhatsapp } = useSettings()
  const [f, setF] = useState({ name: '', phone: '', message: '' })
  const [err, setErr] = useState({})
  const [copied, setCopied] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const canWa = hasWhatsapp && isValidWhatsapp(s.whatsapp)
  const maps = safeHttpUrl(s.mapsUrl)

  const submit = (e) => {
    e.preventDefault()
    const er = {}
    if (f.name.trim().length < 2) er.name = 'Enter your name'
    if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    if (f.message.trim().length < 5) er.message = 'Write a short message'
    setErr(er)
    if (Object.keys(er).length) return
    window.open(waLink(`Hello ${s.shopName},\nName: ${f.name.trim()}\nMobile: ${f.phone}\n${f.message.trim()}`), '_blank', 'noopener')
    notify('Opening WhatsApp…', 'success')
  }
  const copyAddress = async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(s.address)
      else { const t = document.createElement('textarea'); t.value = s.address; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) throw new Error('copy') }
      setCopied(true); notify('Address copied', 'success'); setTimeout(() => setCopied(false), 2000)
    } catch { notify('Could not copy: please select the address and copy it', 'error') }
  }

  return (
    <div className="container-x py-6">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-slate-900 to-blue-900 px-5 py-8 text-white sm:px-10">
        <div className="pointer-events-none absolute -left-10 -top-12 h-52 w-52 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative">
          <h1 className="text-3xl font-bold sm:text-4xl">Contact Us</h1>
          <p className="mt-2 max-w-xl text-white/75">Visit {s.shopName}, call us{canWa ? ' or message us on WhatsApp' : ''}.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {s.phone && <a href={`tel:+91${s.phone}`} className="btn btn-accent" data-testid="hero-call"><Phone size={16} /> Call {s.phone}</a>}
            {canWa && <a href={waLink(`Hello ${s.shopName}, I have a question.`)} target="_blank" rel="noopener noreferrer" className="btn bg-green-700 text-white hover:bg-green-800" data-testid="hero-wa"><MessageCircle size={16} /> WhatsApp</a>}
            {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="btn border border-white/30 text-white hover:bg-white/10"><Navigation size={16} /> Directions</a>}
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Info icon={MapPin} title="Address" action={s.address && <button type="button" onClick={copyAddress} data-testid="copy-address" aria-label="Copy address" className="h-fit shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/10 active:scale-95">{copied ? <span className="inline-flex items-center gap-1 text-green-700"><Check size={13} /> Copied</span> : <span className="inline-flex items-center gap-1"><Copy size={13} /> Copy</span>}</button>}>{s.address}</Info>
          <Info icon={Clock} title="Opening Hours">{s.hours}</Info>
          <Info icon={User} title="Owner">{s.ownerName}</Info>
          {s.phone && <Info icon={Phone} title="Phone"><a className="font-medium text-brand hover:underline" href={`tel:+91${s.phone}`}>{s.phone}</a></Info>}

          {canWa && (
            <section className="rounded-2xl bg-gradient-to-br from-green-50 to-emerald-50 p-4 ring-1 ring-green-100" aria-label="WhatsApp" data-testid="wa-card">
              <p className="flex items-center gap-2 font-semibold text-green-900"><MessageCircle size={18} /> Chat on WhatsApp</p>
              <p className="mt-0.5 text-sm text-green-800/80">Tap a topic and your message is ready to send.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK.map(([label, I, msg]) => <a key={label} href={waLink(msg(s.shopName))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-green-800 shadow-sm ring-1 ring-green-200 transition hover:-translate-y-0.5 hover:bg-green-700 hover:text-white hover:ring-green-700 active:scale-95"><I size={14} /> {label}</a>)}
              </div>
            </section>
          )}

          {/* A map card only when Shop Settings hold a valid link. It opens Google Maps (the site's security policy does not allow embedding other sites). */}
          {maps && (
            <a href={maps} target="_blank" rel="noopener noreferrer" data-testid="map-card" aria-label="Open the shop location in Google Maps" className="hover-lift group relative block overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
              <div className="absolute inset-0 opacity-60" style={{ backgroundImage: 'linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px)', backgroundSize: '28px 28px' }} aria-hidden="true" />
              <div className="absolute inset-0 bg-gradient-to-t from-white/90 via-white/30 to-transparent" aria-hidden="true" />
              <div className="relative flex h-44 flex-col items-center justify-center gap-2 px-4 text-center">
                <span className="float-y flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-white shadow-lg shadow-red-500/40"><MapPin size={24} /></span>
                <p className="line-clamp-2 text-sm font-semibold text-navy">{s.address}</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-1.5 text-xs font-bold text-white transition group-hover:bg-brand"><ExternalLink size={13} /> Open in Google Maps</span>
              </div>
            </a>
          )}
        </div>

        <form onSubmit={submit} noValidate className="space-y-3 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6">
          <h2 className="text-lg font-bold text-navy">Send us a message</h2>
          <div><label htmlFor="c-name" className="mb-1 block text-sm font-medium">Name</label><input id="c-name" aria-invalid={!!err.name} aria-describedby={err.name ? 'c-name-err' : undefined} maxLength={100} className="input" value={f.name} onChange={set('name')} />{err.name && <p id="c-name-err" role="alert" className="mt-1 text-xs text-red-600">{err.name}</p>}</div>
          <div><label htmlFor="c-phone" className="mb-1 block text-sm font-medium">Mobile number</label><input id="c-phone" aria-invalid={!!err.phone} aria-describedby={err.phone ? 'c-phone-err' : undefined} inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={set('phone')} />{err.phone && <p id="c-phone-err" role="alert" className="mt-1 text-xs text-red-600">{err.phone}</p>}</div>
          <div><label htmlFor="c-msg" className="mb-1 block text-sm font-medium">Message</label><textarea id="c-msg" aria-invalid={!!err.message} aria-describedby={err.message ? 'c-msg-err' : undefined} rows={4} maxLength={1000} className="input" value={f.message} onChange={set('message')} />{err.message && <p id="c-msg-err" role="alert" className="mt-1 text-xs text-red-600">{err.message}</p>}</div>
          <button className="btn btn-primary w-full py-3" disabled={!canWa}><MessageCircle size={16} /> Send via WhatsApp</button>
          {!canWa && <p className="text-xs text-slate-500">WhatsApp messaging is not set up yet. Please visit the shop{s.phone ? ` or call ${s.phone}` : ''}.</p>}
        </form>
      </div>
    </div>
  )
}
