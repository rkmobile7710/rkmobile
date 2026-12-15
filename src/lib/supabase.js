import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Only the public anon key is ever used in the browser. Access is enforced by RLS in the database.
// Never put the service_role key in a VITE_* variable: Vite would ship it to every visitor.
export const isConfigured = Boolean(url && anonKey && /^https?:\/\//.test(url))

export const supabase = isConfigured
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null
