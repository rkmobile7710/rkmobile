import { X } from 'lucide-react'

// Removable chips for every active search / filter, plus one button that clears them all.
// Without `onClear` the "Clear All Filters" button is left out.
export default function ActiveFilters({ chips, onRemove, onClear, className = '' }) {
  if (!chips.length) return null
  return (
    <div role="group" aria-label="Active filters" className={`flex flex-wrap items-center gap-2 ${className}`}>
      {chips.map((c) => (
        <button key={c.id} type="button" onClick={() => onRemove(c.id)} aria-label={`Remove filter: ${c.label}`} data-testid="filter-chip"
          className="chip-in inline-flex max-w-full items-center gap-1.5 rounded-full bg-blue-50 py-1.5 pl-3 pr-2 text-xs font-semibold text-brand ring-1 ring-brand/20 transition hover:bg-blue-100 active:scale-95">
          <span className="truncate">{c.label}</span><X size={14} aria-hidden="true" className="shrink-0" />
        </button>
      ))}
      {onClear && <button type="button" onClick={onClear} className="px-1.5 py-1 text-xs font-semibold text-slate-500 underline-offset-2 transition hover:text-red-600 hover:underline">Clear All Filters</button>}
    </div>
  )
}
