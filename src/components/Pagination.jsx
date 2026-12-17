import { ChevronLeft, ChevronRight } from 'lucide-react'

// Page numbers with ellipsis: 1 … 4 5 [6] 7 8 … 20
const pagesFor = (page, last) => {
  const set = new Set([1, last, page, page - 1, page + 1, page - 2, page + 2].filter((n) => n >= 1 && n <= last))
  const out = []; let prev = 0
  for (const n of [...set].sort((a, b) => a - b)) { if (n - prev > 1) out.push('gap' + n); out.push(n); prev = n }
  return out
}

export default function Pagination({ page, pageSize, total, onChange, className = '' }) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  if (last <= 1) return null
  const btn = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <nav aria-label="Pagination" className={`mt-6 flex flex-wrap items-center justify-center gap-1.5 ${className}`}>
      <button className={`${btn} bg-white hover:bg-slate-50`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
      {pagesFor(page, last).map((n) => typeof n === 'string'
        ? <span key={n} className="px-1 text-slate-500" aria-hidden="true">…</span>
        : <button key={n} onClick={() => onChange(n)} aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined}
            className={`${btn} ${n === page ? 'border-brand bg-brand text-white' : 'bg-white hover:bg-slate-50'}`}>{n}</button>)}
      <button className={`${btn} bg-white hover:bg-slate-50`} disabled={page >= last} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
    </nav>
  )
}
