import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { friendlyError } from '../../lib/errors.js'

export default function Login() {
  const nav = useNavigate()
  const { adminSignIn, isAdmin, loading } = useAuth()
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false)
  if (!loading && isAdmin) return <Navigate to="/admin/dashboard" replace />
  const submit = async (e) => {
    e.preventDefault(); const er = {}
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email address'
    if (f.password.length < 6) er.password = 'Password must be at least 6 characters'
    setErr(er); if (Object.keys(er).length) return
    setBusy(true)
    try { await adminSignIn(f.email.trim(), f.password); nav('/admin/dashboard', { replace: true }) }
    catch (ex) { setErr({ form: friendlyError(ex) }) } finally { setBusy(false) }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy p-4">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white"><Lock /></span>
          <h1 className="mt-3 text-xl font-bold text-navy">RK MOBILE Admin</h1><p className="text-sm text-slate-500">Authorized staff only</p></div>
        <div><label htmlFor="em" className="mb-1 block text-sm font-medium">Email</label><input id="em" aria-invalid={!!err.email} aria-describedby={err.email ? 'em-err' : undefined} type="email" autoComplete="username" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />{err.email && <p id="em-err" role="alert" className="mt-1 text-xs text-red-600">{err.email}</p>}</div>
        <div><label htmlFor="pw" className="mb-1 block text-sm font-medium">Password</label><input id="pw" aria-invalid={!!err.password} aria-describedby={err.password ? 'pw-err' : undefined} type="password" autoComplete="current-password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />{err.password && <p id="pw-err" role="alert" className="mt-1 text-xs text-red-600">{err.password}</p>}</div>
        {err.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err.form}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}
