import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { supabase } from '../lib/supabase.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

async function loadProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('id, full_name, phone, role').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [booting, setBooting] = useState(true)       // resolving the stored session
  const [profileLoading, setProfileLoading] = useState(false)
  const userId = session?.user?.id || null

  useEffect(() => {
    let live = true
    supabase.auth.getSession().then(({ data }) => { if (live) { setSession(data.session); setBooting(false) } })
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => { setSession(s) })   // no awaits in here (Supabase deadlock rule)
    return () => { live = false; sub.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!userId) { setProfile(null); setProfileLoading(false); return }
    let live = true
    setProfileLoading(true)
    loadProfile(userId).then((p) => live && setProfile(p)).catch(() => live && setProfile(null)).finally(() => live && setProfileLoading(false))
    return () => { live = false }
  }, [userId])

  const signUp = useCallback(async ({ email, password, fullName }) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
    if (error) throw error
    return { needsEmailConfirmation: !data.session }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  // Admin sign-in: authenticate, then ask the DATABASE for the role. Non-admins are signed straight back out.
  const adminSignIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    const p = await loadProfile(data.user.id).catch(() => null)
    if (p?.role !== 'admin') {
      await supabase.auth.signOut()
      throw new Error('This account does not have admin access')
    }
    setProfile(p)
  }, [])

  const signOut = useCallback(async () => { await supabase.auth.signOut() }, [])

  const updateProfile = useCallback(async ({ full_name, phone }) => {
    const { data, error } = await supabase.from('profiles').update({ full_name, phone }).eq('id', userId).select('id, full_name, phone, role').single()
    if (error) throw error
    setProfile(data)
  }, [userId])

  const value = useMemo(() => ({
    session, user: session?.user || null, profile,
    isAdmin: profile?.role === 'admin',
    loading: booting || (!!userId && profileLoading),
    signUp, signIn, adminSignIn, signOut, updateProfile,
  }), [session, profile, booting, userId, profileLoading, signUp, signIn, adminSignIn, signOut, updateProfile])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
