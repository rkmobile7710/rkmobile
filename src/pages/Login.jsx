import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { friendlyError } from '../lib/errors.js'

const safeNext = (n) => (n && /^\/(?!\/)/.test(n) && !n.startsWith('/admin') ? n : '/account')
import { useSeo } from '../hooks/useSeo.js'

export default function Login({ mode: initial = 'login' }) {
  const { user, loading, signIn, signUp } = useAuth()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [mode, setMode] = useState(initial)
  useSeo({ title: mode === 'login' ? 'Log in' : 'Create account', noindex: true })
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const next = safeNext(sp.get('next'))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  if (!loading && user) return <Navigate to={next} replace />

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (mode === 'signup' && f.name.trim().length < 2) er.name = 'Enter your name'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email address'
    if (f.password.length < (mode === 'signup' ? 8 : 6)) er.password = mode === 'signup' ? 'Use at least 8 characters' : 'Enter your password'
    setErr(er); setMsg('')
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { needsEmailConfirmation } = await signUp({ email: f.email.trim(), password: f.password, fullName: f.name.trim() })
        if (needsEmailConfirmation) setMsg('Account created. Check your email and click the confirmation link, then log in.')
        else nav(next, { replace: true })
      } else {
        await signIn(f.email.trim(), f.password)
        nav(next, { replace: true })
      }
    } catch (ex) { setErr({ form: friendlyError(ex) }) } finally { setBusy(false) }
  }

  return (
    <div className="container-x flex justify-center py-10">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-card">
        <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-semibold">
          {[['login', 'Log in'], ['signup', 'Sign up']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setMode(k); setErr({}); setMsg('') }} aria-pressed={mode === k} className={`rounded-md py-2 ${mode === k ? 'bg-white text-navy shadow' : 'text-slate-600'}`}>{l}</button>))}
        </div>
        <h1 className="text-xl font-bold text-navy">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        {mode === 'signup' && (
          <div><label htmlFor="su-name" className="mb-1 block text-sm font-medium">Full name</label><input id="su-name" aria-invalid={!!err.name} aria-describedby={err.name ? 'su-name-err' : undefined} autoComplete="name" maxLength={100} className="input" value={f.name} onChange={set('name')} />{err.name && <p id="su-name-err" role="alert" className="mt-1 text-xs text-red-600">{err.name}</p>}</div>)}
        <div><label htmlFor="em" className="mb-1 block text-sm font-medium">Email</label><input id="em" aria-invalid={!!err.email} aria-describedby={err.email ? 'em-err' : undefined} type="email" autoComplete="email" className="input" value={f.email} onChange={set('email')} />{err.email && <p id="em-err" role="alert" className="mt-1 text-xs text-red-600">{err.email}</p>}</div>
        <div><label htmlFor="pw" className="mb-1 block text-sm font-medium">Password</label><input id="pw" aria-invalid={!!err.password} aria-describedby={err.password ? 'pw-err' : undefined} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input" value={f.password} onChange={set('password')} />{err.password && <p id="pw-err" role="alert" className="mt-1 text-xs text-red-600">{err.password}</p>}</div>
        {err.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err.form}</p>}
        {msg && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{msg}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        <p className="text-center text-xs text-slate-500">You can also <Link to="/products" className="font-semibold text-brand">continue shopping as a guest</Link>.</p>
      </form>
    </div>
  )
}
