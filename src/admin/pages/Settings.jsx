import { useState } from 'react'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Field, Card, Toggle } from '../components/ui.jsx'

const https = (v) => !v || /^https:\/\/\S+$/.test(v.trim())

export default function Settings() {
  const { settings, saveSettings, notify } = useAdmin()
  const [f, setF] = useState(settings); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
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
      <Card className="max-w-3xl"><form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Shop name *" error={err.shopName}><input className="input" maxLength={80} value={f.shopName} onChange={set('shopName')} /></Field>
        <Field label="Owner name *" error={err.ownerName}><input className="input" maxLength={80} value={f.ownerName} onChange={set('ownerName')} /></Field>
        <Field label="Phone number" error={err.phone}><input inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="WhatsApp number" error={err.whatsapp} hint="With country code, digits only. WhatsApp buttons stay hidden until this is set."><input inputMode="numeric" maxLength={15} className="input" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
        <div className="sm:col-span-2"><Field label="Address *" error={err.address}><textarea rows={2} maxLength={300} className="input" value={f.address} onChange={set('address')} /></Field></div>
        <Field label="Opening hours *" error={err.hours}><input className="input" maxLength={100} value={f.hours} onChange={set('hours')} /></Field>
        <Field label="Google Maps link" error={err.mapsUrl}><input className="input" value={f.mapsUrl} onChange={set('mapsUrl')} /></Field>
        <Field label="Facebook link" error={err.facebook}><input className="input" value={f.facebook} onChange={set('facebook')} /></Field>
        <Field label="Instagram link" error={err.instagram}><input className="input" value={f.instagram} onChange={set('instagram')} /></Field>
        <Field label="YouTube link" error={err.youtube}><input className="input" value={f.youtube} onChange={set('youtube')} /></Field>
        <div className="flex items-center gap-3 sm:col-span-2"><Toggle label="Cash on Delivery" checked={f.codEnabled} onChange={(v) => setF({ ...f, codEnabled: v })} /><span className="text-sm">Allow Cash on Delivery at checkout</span></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn btn-outline" onClick={() => { setF(settings); setErr({}) }}>Reset</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button></div>
      </form></Card>
    </>
  )
}
