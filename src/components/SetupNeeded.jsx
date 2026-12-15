export default function SetupNeeded() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div className="max-w-lg rounded-2xl bg-white p-8 shadow-card">
        <h1 className="text-xl font-bold text-navy">Backend not connected</h1>
        <p className="mt-2 text-sm text-slate-600">
          Set <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_URL</code> and <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_ANON_KEY</code> in
          a <code className="rounded bg-slate-100 px-1">.env</code> file (local) or in the Vercel project settings (production), then restart / redeploy.
        </p>
        <p className="mt-3 text-sm text-slate-500">Full steps are in <code className="rounded bg-slate-100 px-1">docs/SUPABASE_SETUP.md</code>.</p>
      </div>
    </div>
  )
}
