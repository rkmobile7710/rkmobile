import { useState } from 'react'
import { MapPin, Clock, User, MessageCircle, ExternalLink, Phone } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'
import { useShop } from '../context/ShopContext.jsx'

const Info = ({ icon: I, title, children }) => (
  <div className="flex gap-3 rounded-xl bg-white p-4 shadow-card"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><I size={20} /></span>
    <div><p className="font-semibold text-navy">{title}</p><div className="text-sm text-slate-600">{children}</div></div></div>
)
import { useSeo } from '../hooks/useSeo.js'

export default function Contact() {
  useSeo({ title: 'Contact Us', description: 'Visit, call or WhatsApp RK MOBILE in Ghazipur. Address, opening hours and map.' })
  const { notify } = useShop()
  const { settings: s, waLink, hasWhatsapp } = useSettings()
  const [f, setF] = useState({ name: '', phone: '', message: '' })
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = (e) => {
    e.preventDefault()
    const er = {}
    if (f.name.trim().length < 2) er.name = 'Enter your name'
    if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    if (f.message.trim().length < 5) er.message = 'Write a short message'
    setErr(er)
    if (Object.keys(er).length) return
    window.open(waLink(`Hello ${s.shopName},\nName: ${f.name.trim()}\nMobile: ${f.phone}\n${f.message.trim()}`), '_blank', 'noopener')
    notify('Opening WhatsApp…')
  }
  return (
    <div className="container-x py-6">
      <h1 className="h1">Contact Us</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Info icon={MapPin} title="Address">{s.address}</Info>
          <Info icon={Clock} title="Opening Hours">{s.hours}</Info>
          <Info icon={User} title="Owner">{s.ownerName}</Info>
          {s.phone && <Info icon={Phone} title="Phone"><a className="text-brand hover:underline" href={`tel:+91${s.phone}`}>{s.phone}</a></Info>}
          {s.mapsUrl && <a href={s.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline w-full"><ExternalLink size={16} /> Open in Google Maps</a>}
        </div>
        <form onSubmit={submit} noValidate className="space-y-3 rounded-xl bg-white p-5 shadow-card">
          <h2 className="font-bold text-navy">Send us a message</h2>
          <div><label htmlFor="c-name" className="mb-1 block text-sm font-medium">Name</label><input id="c-name" maxLength={100} className="input" value={f.name} onChange={set('name')} />{err.name && <p className="mt-1 text-xs text-red-600">{err.name}</p>}</div>
          <div><label htmlFor="c-phone" className="mb-1 block text-sm font-medium">Mobile number</label><input id="c-phone" inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={set('phone')} />{err.phone && <p className="mt-1 text-xs text-red-600">{err.phone}</p>}</div>
          <div><label htmlFor="c-msg" className="mb-1 block text-sm font-medium">Message</label><textarea id="c-msg" rows={4} maxLength={1000} className="input" value={f.message} onChange={set('message')} />{err.message && <p className="mt-1 text-xs text-red-600">{err.message}</p>}</div>
          <button className="btn btn-primary w-full" disabled={!hasWhatsapp}><MessageCircle size={16} /> Send via WhatsApp</button>
          {!hasWhatsapp && <p className="text-xs text-slate-500">WhatsApp messaging is not set up yet. Please visit the shop{s.phone ? ` or call ${s.phone}` : ''}.</p>}
        </form>
      </div>
    </div>
  )
}
