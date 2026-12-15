// Read-only access to PUBLIC data using the public anon key (the same key the browser uses; Row Level Security applies).
const url = () => (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '')
const key = () => process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ''

export const configured = () => !!(url() && key())

export async function rest(path) {
  const res = await fetch(`${url()}/rest/v1/${path}`, { headers: { apikey: key(), Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  return res.json()
}
export const storageUrl = (bucket, path) => (path ? `${url()}/storage/v1/object/public/${bucket}/${path}` : null)
