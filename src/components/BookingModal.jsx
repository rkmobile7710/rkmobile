import { useEffect, useState } from 'react'
import { X, MessageCircle, User, Phone, Smartphone } from 'lucide-react'
import { getIcon } from '../lib/icons.js'
import { services } from '../data/content.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { createBooking } from '../services/bookings.js'
import { bookingMessage } from '../lib/whatsapp.js'
import { friendlyError } from '../lib/errors.js'
import Overlay from './Overlay.jsx'
import { useQueryClient } from '@tanstack/react-query'

// Saves the enquiry in Supabase (service_bookings) so the shop can see and manage it in /admin/bookings,
// then offers a pre-filled WhatsApp message. The booking is saved even if WhatsApp is not configured.
export default function BookingModal({ service, onClose }) {
  const { notify } = useShop()
  const { user, profile } = useAuth()
  const { waLink, settings } = useSettings()
  const qc = useQueryClient()
  const [f, setF] = useState({ name: '', phone: '', serviceId: service.id, device: '', note: '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)       // { ref, message }
  const svc = services.find((s) => s.id === f.serviceId)
  const set = (k, clean) => (e) => setF((x) => ({ ...x, [k]: clean ? clean(e.target.value) : e.target.value }))

  useEffect(() => { if (profile) setF((x) => ({ ...x, name: x.name || profile.full_name || '', phone: x.phone || profile.phone || '' })) }, [profile])

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const er = {}
    if (f.name.trim().length < 2) er.name = 'Enter your name'
    if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      const { ref } = await createBooking({ userId: user?.id, name: f.name, phone: f.phone, service: svc, device: f.device, details: f.note })
      qc.invalidateQueries({ queryKey: ['my-bookings'] })
      setDone({ ref, message: bookingMessage(settings.shopName, { ref, service: svc.title, name: f.name.trim(), phone: f.phone, device: svc.needsDevice ? f.device.trim() : '', details: f.note.trim() }) })
    } catch (ex) { setErr({ form: friendlyError(ex) }) } finally { setBusy(false) }
  }

  const wa = done && waLink(done.message)
  return (
    <Overlay onClose={onClose}>
      {(close) => (
      <div role="dialog" aria-modal="true" aria-label="Book a service" className="sheet-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        {done ? (
          <div className="space-y-4 text-center" data-testid="booking-done">
            <span className="pop-in mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
            <h3 className="text-lg font-bold text-navy">Booking received</h3>
            <p className="text-sm text-slate-600">{settings.shopName} will contact you on <strong>{f.phone}</strong> soon.</p>
            <p className="rounded-lg bg-slate-100 py-2 font-mono font-bold text-navy">Ref: <span data-testid="booking-ref">{done.ref}</span></p>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-700 py-3 text-white hover:bg-green-800"><MessageCircle size={18} /> Also send on WhatsApp</a>}
            <button className="btn btn-outline w-full" onClick={() => { notify('Booking saved', 'success'); close() }}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy">Book a Service</h3>
              <button type="button" onClick={close} aria-label="Close" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-navy active:scale-90"><X size={20} /></button>
            </div>
            <div className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br ${svc.tone} p-3 text-white`} data-testid="booking-service">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30">{(() => { const I = getIcon(svc.icon); return <I size={22} /> })()}</span>
              <div className="min-w-0"><p className="truncate text-sm font-bold">{svc.title}</p><p className="line-clamp-1 text-xs text-white/85">{svc.description}</p></div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-name">Your name</label>
              <div className="relative"><User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input id="bk-name" aria-invalid={!!err.name} aria-describedby={err.name ? 'bk-name-err' : undefined} className="input !pl-9" maxLength={100} value={f.name} onChange={set('name')} autoComplete="name" /></div>
              {err.name && <p id="bk-name-err" role="alert" className="mt-1 text-xs text-red-600">{err.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-phone">Mobile number</label>
              <div className="relative"><Phone size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input id="bk-phone" aria-invalid={!!err.phone} aria-describedby={err.phone ? 'bk-phone-err' : undefined} inputMode="numeric" maxLength={10} className="input !pl-9" value={f.phone} onChange={set('phone', (v) => v.replace(/\D/g, '').slice(0, 10))} autoComplete="tel-national" /></div>
              {err.phone && <p id="bk-phone-err" role="alert" className="mt-1 text-xs text-red-600">{err.phone}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-svc">Service</label>
              <select id="bk-svc" className="input" value={f.serviceId} onChange={set('serviceId')}>
                {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>
            {svc.needsDevice && (
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="bk-dev">Device model</label>
                <div className="relative"><Smartphone size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input id="bk-dev" className="input !pl-9" maxLength={100} value={f.device} onChange={set('device')} placeholder="e.g. Redmi Note 10" /></div>
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-note">Problem / order details</label>
              <textarea id="bk-note" rows={3} maxLength={1000} className="input" value={f.note} onChange={set('note')} />
              <p className="mt-1 text-right text-[11px] text-slate-500" aria-hidden="true">{f.note.length}/1000</p>
            </div>
            {err.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err.form}</p>}
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Book now'}</button>
            <p className="text-center text-xs text-slate-500">Your request is saved with the shop. You can also send it on WhatsApp afterwards.</p>
          </form>
        )}
      </div>
      )}
    </Overlay>
  )
}
