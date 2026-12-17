import { useState } from 'react'
import { Store, Phone, Share2, CreditCard } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Field, Card, Toggle, Busy } from '../components/ui.jsx'

const https = (v) => !v || /^https:\/\/\S+$/.test(v.trim())
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k])

const Block = ({ icon: Icon, title, hint, children }) => (
  <Card>
    <div className="mb-4 flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand"><Icon size={18} /></span>
      <div><h2 className="text-base font-bold text-navy">{title}</h2><p className="text-xs text-slate-500">{hint}</p></div></div>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </Card>
)

export default function Settings() {
  const { settings, saveSettings, notify } = useAdmin()
  const [f, setF] = useState(settings); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const dirty = !same(f, settings)
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (f.shopName.trim().length < 2) er.shopName = 'Shop name is required'
    if (f.ownerName.trim().length < 2) er.ownerName = 'Owner name is required'
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    if (f.whatsapp && !/^\d{11,15}$/.test(f.whatsapp)) er.whatsapp = 'Digits only with country code, e.g. 91XXXXXXXXXX'
    if (f.address.trim().length < 5) er.address = 'Address is required'
    if (!f.hours.trim()) er.hours = 'Opening hours are required'
    for (const k of ['mapsUrl', 'facebook', 'instagram', 'youtube']) if (!https(f[k])) er[k] = 'Enter a full https:// link'
    setErr(er); if (Object.keys(er).length) return notify('Please fix the highlighted fields', 'err')
    setBusy(true)
    const done = await saveSettings(f)
    setBusy(false)
    if (done) notify('Settings saved. The website now shows the new details.')
  }
  return (
    <>
      <PageHeader title="Shop Settings" subtitle="These details appear across the customer website" />
      <form onSubmit={submit} noValidate className="max-w-3xl space-y-4">
        <Block icon={Store} title="Shop details" hint="Name, owner, address and opening hours.">
          <Field label="Shop name *" error={err.shopName}><input className="input" maxLength={80} value={f.shopName} onChange={set('shopName')} /></Field>
          <Field label="Owner name *" error={err.ownerName}><input className="input" maxLength={80} value={f.ownerName} onChange={set('ownerName')} /></Field>
          <Field className="sm:col-span-2" label="Address *" error={err.address}><textarea rows={2} maxLength={300} className="input" value={f.address} onChange={set('address')} /></Field>
          <Field label="Opening hours *" error={err.hours}><input className="input" maxLength={100} value={f.hours} onChange={set('hours')} /></Field>
          <Field label="Google Maps link" error={err.mapsUrl}><input className="input" placeholder="https://…" value={f.mapsUrl} onChange={set('mapsUrl')} /></Field>
        </Block>
        <Block icon={Phone} title="Contact" hint="How customers reach the shop.">
          <Field label="Phone number" error={err.phone}><input inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={set('phone')} /></Field>
          <Field label="WhatsApp number" error={err.whatsapp} hint="With country code, digits only. WhatsApp buttons stay hidden until this is set."><input inputMode="numeric" maxLength={15} className="input" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
        </Block>
        <Block icon={Share2} title="Social links" hint="Optional. Shown in the website footer.">
          <Field label="Facebook link" error={err.facebook}><input className="input" placeholder="https://…" value={f.facebook} onChange={set('facebook')} /></Field>
          <Field label="Instagram link" error={err.instagram}><input className="input" placeholder="https://…" value={f.instagram} onChange={set('instagram')} /></Field>
          <Field label="YouTube link" error={err.youtube}><input className="input" placeholder="https://…" value={f.youtube} onChange={set('youtube')} /></Field>
        </Block>
        <Block icon={CreditCard} title="Payments" hint="What customers can choose at checkout.">
          <div className="flex items-center gap-3 sm:col-span-2"><Toggle label="Cash on Delivery" checked={f.codEnabled} onChange={(v) => setF({ ...f, codEnabled: v })} /><span className="text-sm">Allow Cash on Delivery at checkout</span></div>
        </Block>
        <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lift backdrop-blur">
          <span className={`mr-auto text-sm font-medium ${dirty ? 'text-amber-700' : 'text-slate-500'}`}>{dirty ? 'You have unsaved changes' : 'All changes saved'}</span>
          <button type="button" className="btn btn-outline" onClick={() => { setF(settings); setErr({}) }}>Reset</button>
          <button className="btn btn-primary" disabled={busy}><Busy on={busy}>Save settings</Busy></button>
        </div>
      </form>
    </>
  )
}
