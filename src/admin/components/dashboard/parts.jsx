import { Link } from 'react-router-dom'

export const Panel = ({ title, note, action, children, className = '', testId }) => (
  <section data-testid={testId} aria-label={title} className={`flex flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card transition-shadow hover:shadow-lift sm:p-5 ${className}`}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="font-bold text-navy">{title}</h2>{note && <p className="text-xs text-slate-500">{note}</p>}</div>
      {action}
    </div>
    {children}
  </section>
)

export const More = ({ to, children = 'View all' }) => <Link to={to} className="-my-1 py-1 text-sm font-semibold text-brand hover:underline">{children}</Link>

export const Nothing = ({ icon: Icon, text }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Icon size={20} /></span>
    <p className="max-w-[16rem] text-sm text-slate-500">{text}</p>
  </div>
)

export const StatCard = ({ label, value, hint, icon: Icon, tone, to }) => (
  <Link to={to} data-testid="stat-card" className="card-lift group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
    <div className="flex items-start justify-between gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-110 ${tone}`}><Icon size={18} /></span>
    </div>
    <p className="mt-2 break-words text-2xl font-extrabold text-navy">{value}</p>
    <p className="mt-1 text-xs text-slate-500">{hint}</p>
  </Link>
)
