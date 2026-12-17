import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { LogOut, ShoppingBag, Heart } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { friendlyError } from '../lib/errors.js'
import { fetchMyBookings } from '../services/bookings.js'
import { BOOKING_STATUS_LABEL } from '../lib/constants.js'
import { fmtDate } from '../lib/utils.js'
import { useSeo } from '../hooks/useSeo.js'

export default function Account() {
  useSeo({ title: 'My Account', noindex: true })
  const { user, profile, loading, updateProfile, signOut } = useAuth()
  const { notify, wishlist } = useShop()
  const [f, setF] = useState({ name: '', phone: '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (profile) setF({ name: profile.full_name || '', phone: profile.phone || '' }) }, [profile])
  const { data: bookings = [] } = useQuery({ queryKey: ['my-bookings', user?.id], queryFn: () => fetchMyBookings(user.id), enabled: !!user, staleTime: 15_000 })

  if (loading) return <div className="container-x py-10"><div className="h-48 max-w-lg animate-pulse rounded-2xl bg-slate-200" /></div>
  if (!user) return <Navigate to="/login?next=/account" replace />

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (f.name.trim().length < 2) er.name = 'Enter your name'
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
    setErr(er); if (Object.keys(er).length) return
    setBusy(true)
    try { await updateProfile({ full_name: f.name.trim(), phone: f.phone || null }); notify('Profile updated') }
    catch (ex) { notify(friendlyError(ex)) } finally { setBusy(false) }
  }
  return (
    <div className="container-x py-8">
      <h1 className="h1">My Account</h1>
      <div className="mt-4 grid max-w-lg grid-cols-2 gap-3">
        <Link to="/orders" className="flex items-center gap-2 rounded-xl bg-white p-4 font-semibold text-navy shadow-card hover:shadow-lg"><ShoppingBag size={20} className="text-brand" /> My Orders</Link>
        <Link to="/wishlist" className="flex items-center gap-2 rounded-xl bg-white p-4 font-semibold text-navy shadow-card hover:shadow-lg"><Heart size={20} className="text-red-500" /> Wishlist ({wishlist.length})</Link>
      </div>
      <form onSubmit={submit} noValidate className="mt-5 max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-card">
        <h2 className="font-bold text-navy">My Profile</h2>
        <div><label className="mb-1 block text-sm font-medium">Email</label><input className="input bg-slate-50" value={user.email} disabled /></div>
        <div><label htmlFor="pf-name" className="mb-1 block text-sm font-medium">Full name</label><input id="pf-name" aria-invalid={!!err.name} aria-describedby={err.name ? 'pf-name-err' : undefined} maxLength={100} className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />{err.name && <p id="pf-name-err" role="alert" className="mt-1 text-xs text-red-600">{err.name}</p>}</div>
        <div><label htmlFor="pf-phone" className="mb-1 block text-sm font-medium">Mobile number</label><input id="pf-phone" aria-invalid={!!err.phone} aria-describedby={err.phone ? 'pf-phone-err' : undefined} inputMode="numeric" maxLength={10} className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />{err.phone && <p id="pf-phone-err" role="alert" className="mt-1 text-xs text-red-600">{err.phone}</p>}</div>
        <div className="flex justify-between gap-2">
          <button type="button" className="btn btn-outline" onClick={async () => { await signOut(); notify('Logged out') }}><LogOut size={16} /> Log out</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
      {bookings.length > 0 && (
        <section className="mt-5 max-w-lg rounded-2xl bg-white p-6 shadow-card">
          <h2 className="mb-3 font-bold text-navy">My service bookings</h2>
          <ul className="divide-y text-sm">
            {bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="truncate font-medium text-navy">{b.service}</p><p className="text-xs text-slate-500">Ref {b.ref} · {fmtDate(b.date)}{b.device ? ` · ${b.device}` : ''}</p></div>
                <StatusBadge s={BOOKING_STATUS_LABEL[b.status] || b.status} />
              </li>))}
          </ul>
        </section>)}
    </div>
  )
}
