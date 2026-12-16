import { Minus, Plus } from 'lucide-react'
// Quantity selector. `max` is the available stock; the buttons disable at the limits.
export default function QtyStepper({ value, max, onChange, compact = false, className = '' }) {
  const btn = compact ? 'h-10 w-9' : 'h-11 w-11'
  return (
    <div className={`inline-flex items-center rounded-xl border border-slate-300 bg-white ${className}`} role="group" aria-label="Quantity">
      <button type="button" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)} className={`${btn} flex items-center justify-center rounded-l-xl text-slate-600 transition hover:bg-slate-100 active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent`}><Minus size={16} /></button>
      <span className={`${compact ? 'w-7' : 'w-10'} select-none text-center font-bold text-navy`} aria-live="polite" data-testid="qty-value">{value}</span>
      <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)} className={`${btn} flex items-center justify-center rounded-r-xl text-slate-600 transition hover:bg-slate-100 active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent`}><Plus size={16} /></button>
    </div>
  )
}
