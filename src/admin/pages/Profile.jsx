import { useEffect, useState } from 'react'
import { LogOut, ShieldCheck, Mail, Clock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, Card, Field, Busy } from '../components/ui.jsx'
import { friendlyError } from '../../lib/errors.js'

// The signed-in admin's own details. Only name and mobile number can be changed (same call the customer Account page uses).
export default function Profile() {
  const { user, profile, updateProfile, signOut } = useAuth()
  const { notify } = useAdmin()
  const nav = useNavigate()
  const [f, setF] = useState({ name: profile?.full_name || '', phone: profile?.phone || '' })
  const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  useEffect(() => { if (profile) setF({ name: profile.full_name || '', phone: profile.phone || '' }) }, [profile])
  const who = profile?.full_name || user?.email || 'Admin'
  const dirty = f.name !== (profile?.full_name || '') || f.phone !== (profile?.phone || '')
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (f.name.trim().length < 2) er.name = 'Enter your name'
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    setErr(er); if (Object.keys(er).length) return notify('Please fix the highlighted fields', 'err')
    setBusy(true)
    try { await updateProfile({ full_name: f.name.trim(), phone: f.phone || null }); notify('Profile updated') }
    catch (ex) { notify(friendlyError(ex), 'err') } finally { setBusy(false) }
  }
  const last = user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : null
  return (
    <>
      <PageHeader title="My Profile" subtitle="Your administrator account" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-[18rem_1fr]">
        <Card className="text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand text-3xl font-bold text-white">{who[0].toUpperCase()}</span>
          <p className="mt-3 truncate text-lg font-bold text-navy">{who}</p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-brand"><ShieldCheck size={12} />Administrator</span>
          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-left text-sm">
            <div className="flex gap-2"><Mail size={15} className="mt-0.5 shrink-0 text-slate-500" /><div className="min-w-0"><dt className="sr-only">Email</dt><dd className="truncate">{user?.email}</dd></div></div>
            {last && <div className="flex gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-slate-500" /><div><dt className="text-xs text-slate-500">Last sign-in</dt><dd>{last}</dd></div></div>}
          </dl>
          <button className="btn btn-outline mt-4 w-full text-red-600" onClick={async () => { await signOut(); nav('/admin/login') }}><LogOut size={16} /> Log out</button>
        </Card>
        <Card>
          <h2 className="mb-4 text-base font-bold text-navy">Personal details</h2>
          <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name *" error={err.name}><input className="input" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Mobile number" error={err.phone}><input inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field className="sm:col-span-2" label="Email" hint="Your sign-in email cannot be changed here."><input className="input bg-slate-50 text-slate-500" value={user?.email || ''} readOnly /></Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn btn-outline" disabled={!dirty || busy} onClick={() => { setF({ name: profile?.full_name || '', phone: profile?.phone || '' }); setErr({}) }}>Reset</button>
              <button className="btn btn-primary" disabled={busy || !dirty}><Busy on={busy}>Save changes</Busy></button>
            </div>
          </form>
        </Card>
      </div>
    </>
  )
}
