import { useEffect, useState } from 'react'
import { X, MessageCircle, CheckCircle2 } from 'lucide-react'
import { services } from '../data/content.js'
import { useSettings } from '../context/SettingsContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { createBooking } from '../services/bookings.js'
import { bookingMessage } from '../lib/whatsapp.js'
import { friendlyError } from '../lib/errors.js'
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
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])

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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Book a service" onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        {done ? (
          <div className="space-y-4 text-center" data-testid="booking-done">
            <CheckCircle2 size={52} className="mx-auto text-green-600" />
            <h3 className="text-lg font-bold text-navy">Booking received</h3>
            <p className="text-sm text-slate-600">{settings.shopName} will contact you on <strong>{f.phone}</strong> soon.</p>
            <p className="rounded-lg bg-slate-100 py-2 font-mono font-bold text-navy">Ref: <span data-testid="booking-ref">{done.ref}</span></p>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-green-500 py-3 text-white hover:bg-green-600"><MessageCircle size={18} /> Also send on WhatsApp</a>}
            <button className="btn btn-outline w-full" onClick={() => { notify('Booking saved'); onClose() }}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy">Book a Service</h3>
              <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-name">Your name</label>
              <input id="bk-name" className="input" maxLength={100} value={f.name} onChange={set('name')} autoComplete="name" />
              {err.name && <p className="mt-1 text-xs text-red-600">{err.name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-phone">Mobile number</label>
              <input id="bk-phone" inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={set('phone', (v) => v.replace(/\D/g, '').slice(0, 10))} autoComplete="tel-national" />
              {err.phone && <p className="mt-1 text-xs text-red-600">{err.phone}</p>}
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
                <input id="bk-dev" className="input" maxLength={100} value={f.device} onChange={set('device')} placeholder="e.g. Redmi Note 10" />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="bk-note">Problem / order details</label>
              <textarea id="bk-note" rows={3} maxLength={1000} className="input" value={f.note} onChange={set('note')} />
            </div>
            {err.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err.form}</p>}
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Book now'}</button>
            <p className="text-center text-xs text-slate-500">Your request is saved with the shop. You can also send it on WhatsApp afterwards.</p>
          </form>
        )}
      </div>
    </div>
  )
}
