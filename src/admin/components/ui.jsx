import { Children, cloneElement, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import Overlay from '../../components/Overlay.jsx'
import { X, AlertTriangle, ImagePlus, Loader2, Search, Inbox, UploadCloud } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { validateImage } from '../../services/storage.js'
import { LOW_STOCK } from '../../lib/constants.js'

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0"><h1 className="text-2xl font-bold text-navy">{title}</h1>{subtitle && <p className="mt-0.5 max-w-2xl text-sm text-slate-500">{subtitle}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
)

export const Spinner = ({ size = 16, className = '' }) => <Loader2 size={size} className={`animate-spin ${className}`} aria-hidden="true" />

// A button label that swaps to a spinner while an action runs: <Busy on={busy}>Save</Busy>
export const Busy = ({ on, children, busyText }) => (on ? <><Spinner />{busyText || 'Saving…'}</> : children)

// Dialog. The panel itself takes focus when it opens so keyboard users land inside it; Escape and a click on the backdrop close it (see Overlay).
// `footer` is pinned to the bottom so Save / Cancel stay visible while a long form scrolls.
export function Modal({ title, subtitle, onClose, children, footer, wide }) {
  const panel = useRef(null)
  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [])
  return (
    <Overlay onClose={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`sheet-in flex max-h-[92vh] max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift outline-none sm:rounded-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0"><h2 className="truncate text-lg font-bold text-navy">{title}</h2>{subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy"><X size={20} /></button>
        </div>
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">{footer}</div>}
      </div>
    </Overlay>
  )
}

// onConfirm may be async: the button shows a spinner and the dialog closes when the action finishes (success or failure; failures show their own toast).
export function ConfirmDialog({ title, text, details, confirmText = 'Delete', onConfirm, onClose, tone = 'danger' }) {
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const go = async () => {
    setBusy(true)
    try { await onConfirm() } finally { if (alive.current) setBusy(false); onClose() }
  }
  const danger = tone === 'danger'
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}
      footer={<>
        <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className={`btn text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'}`} onClick={go} disabled={busy}><Busy on={busy} busyText="Working…">{confirmText}</Busy></button>
      </>}>
      <div className="flex gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${danger ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}><AlertTriangle size={20} /></span>
        <div className="min-w-0 text-sm text-slate-600"><p>{text}</p>{details}</div>
      </div>
    </Modal>
  )
}

// Label + control + hint / error. The error is announced to screen readers and linked to the control (aria-invalid / aria-describedby).
export function Field({ label, error, children, hint, className = '' }) {
  const id = useId()
  const note = error ? `${id}-e` : hint ? `${id}-h` : undefined
  const only = Children.count(children) === 1 && Children.only(children)
  const control = isValidElement(only) && typeof only.type === 'string'
    ? cloneElement(only, { 'aria-invalid': error ? true : undefined, 'aria-describedby': note, className: `${only.props.className || ''}${error ? ' !border-red-400 !ring-2 !ring-red-100' : ''}` })
    : children
  return (
    <label className={`block ${className}`}><span className="mb-1 block text-sm font-medium text-ink">{label}</span>{control}
      {hint && !error && <span id={`${id}-h`} className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span id={`${id}-e`} role="alert" className="mt-1 block text-xs font-medium text-red-600">{error}</span>}</label>
  )
}

// A titled block inside a long form.
export const Section = ({ title, hint, children }) => (
  <fieldset className="rounded-xl border border-slate-200 p-4">
    <legend className="px-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{title}</legend>
    {hint && <p className="-mt-1 mb-3 text-xs text-slate-500">{hint}</p>}
    {children}
  </fieldset>
)

export const Toggle = ({ checked, onChange, label }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-slate-300'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
)

const statusCls = {
  Pending: 'bg-amber-100 text-amber-800', Confirmed: 'bg-blue-100 text-blue-800', Processing: 'bg-indigo-100 text-indigo-800', 'Ready for Pickup': 'bg-teal-100 text-teal-800',
  Shipped: 'bg-purple-100 text-purple-800', Delivered: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800',
  approved: 'bg-green-100 text-green-800', hidden: 'bg-slate-200 text-slate-700',
}
export const StatusBadge = ({ s }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusCls[s] || 'bg-slate-100'}`}>{s}</span>

const tones = {
  green: 'bg-green-50 text-green-700 ring-green-600/20', slate: 'bg-slate-100 text-slate-600 ring-slate-500/20', red: 'bg-red-50 text-red-700 ring-red-600/20',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20', amber: 'bg-amber-50 text-amber-800 ring-amber-600/20', blue: 'bg-blue-50 text-blue-700 ring-blue-600/20',
}
export const Pill = ({ tone = 'slate', dot, children }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tones[tone]}`}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}{children}</span>
)
export const StockPill = ({ stock }) => (stock <= 0 ? <Pill tone="red" dot>Out of stock</Pill> : stock <= LOW_STOCK ? <Pill tone="orange" dot>Low stock</Pill> : <Pill tone="green" dot>In stock</Pill>)

export const Card = ({ children, className = '' }) => <div className={`rounded-xl bg-white p-4 shadow-card ${className}`}>{children}</div>

// On phones the table turns into one card per row (see .rtable in index.css). The column titles are copied into
// each cell as data-label, so every page's table works without extra code.
export function TableWrap({ children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const t = ref.current; if (!t) return
    const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim())
    t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (heads[i]) td.setAttribute('data-label', heads[i]) }))
  })
  return <div className="overflow-x-auto rounded-xl bg-white shadow-card"><table ref={ref} className="rtable w-full text-left text-sm md:min-w-[640px]">{children}</table></div>
}
export const Th = ({ children, className = '' }) => <th className={`whitespace-nowrap bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${className}`}>{children}</th>
export const Td = ({ children, className = '' }) => <td className={`border-t border-slate-100 px-4 py-3 ${className}`}>{children}</td>

export const Empty = ({ text, icon: Icon = Inbox, action }) => (
  <div className="rounded-xl bg-white p-10 text-center shadow-card">
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Icon size={22} /></span>
    <p className="mx-auto mt-3 max-w-sm text-sm text-slate-500">{text}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
)

// Grey placeholder shapes while something loads.
export const Skeleton = ({ className = '' }) => <div aria-hidden="true" className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />
export const TableSkeleton = ({ rows = 6 }) => (
  <div role="status" aria-label="Loading" className="space-y-px overflow-hidden rounded-xl bg-white shadow-card">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-3 border-t border-slate-100 p-4 first:border-0"><Skeleton className="h-10 w-10 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-2/5" /><Skeleton className="h-3 w-1/4" /></div><Skeleton className="hidden h-6 w-16 sm:block" /></div>)}
  </div>
)

export const SearchInput = ({ label, value, onChange, placeholder }) => (
  <div className="relative min-w-[200px] flex-1">
    <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-500" />
    <input type="search" aria-label={label} placeholder={placeholder} className="input !pl-9 !pr-9" value={value} onChange={(e) => onChange(e.target.value)} />
    {value && <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-navy" onClick={() => onChange('')}><X size={16} /></button>}
  </div>
)

// Row of pill buttons with counts, e.g. status tabs. items: [[value, label, count?]]
export const FilterTabs = ({ label, items, value, onChange }) => (
  <div role="group" aria-label={label} className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
    {items.map(([v, l, n]) => (
      <button key={v || 'all'} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
        className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${value === v ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-brand hover:text-brand'}`}>
        {l}{n !== undefined && <span className={`rounded-full px-1.5 text-[11px] ${value === v ? 'bg-black/20' : 'bg-slate-100 text-slate-600'}`}>{n}</span>}
      </button>))}
  </div>
)

export const SummaryStrip = ({ items }) => (
  <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
    {items.map(([label, value, tone = 'text-navy']) => (
      <div key={label} className="rounded-xl bg-white px-4 py-3 shadow-card"><p className="text-xs font-medium text-slate-500">{label}</p><p className={`mt-0.5 text-xl font-bold ${tone}`}>{value}</p></div>))}
  </div>
)

export const Avatar = ({ name = '?', className = '' }) => (
  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-brand ${className}`}>{(name.trim()[0] || '?').toUpperCase()}</span>
)

// Picks images and previews them locally. Files are uploaded to Supabase Storage when the form is saved.
// Items are either existing ({ id?, path, url }) or new ({ url: blob preview, file }). Drag and drop works too.
export function ImageUploader({ images, onChange, multiple = true, max = 6, size = 'h-24 w-24' }) {
  const { notify } = useAdmin(); const ref = useRef(); const [drag, setDrag] = useState(false)
  const take = (files) => {
    const good = []
    for (const f of Array.from(files)) {
      const problem = validateImage(f)
      if (problem) { notify(`${f.name}: ${problem}`, 'err'); continue }
      good.push({ url: URL.createObjectURL(f), name: f.name, file: f })
    }
    if (!good.length) return
    onChange(multiple ? [...images, ...good].slice(0, max) : good.slice(0, 1))
  }
  const pick = (e) => { take(e.target.files); e.target.value = '' }
  const canAdd = multiple ? images.length < max : !images.length
  return (
    <div onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (canAdd) take(e.dataTransfer.files) }}
      className={`rounded-xl border-2 border-dashed p-3 transition ${drag ? 'border-brand bg-blue-50' : 'border-slate-200'}`}>
      <div className="flex flex-wrap gap-3">
        {images.map((im, i) => (
          <div key={im.url} className="group relative">
            <div className={`overflow-hidden rounded-lg border border-slate-200 bg-slate-50 ${size}`}><img src={im.url} alt={im.name || `Image ${i + 1}`} className="h-full w-full object-cover" /></div>
            {i === 0 && multiple && <span className="absolute bottom-1 left-1 rounded bg-navy/80 px-1.5 text-[10px] font-semibold text-white">Main</span>}
            {im.file && <span className="absolute left-1 top-1 rounded bg-brand px-1.5 text-[10px] font-semibold text-white">New</span>}
            <button type="button" aria-label="Remove image" onClick={() => onChange(images.filter((_, n) => n !== i))} className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-1 text-white shadow hover:bg-red-700"><X size={12} /></button>
          </div>))}
        {canAdd && (
          <button type="button" onClick={() => ref.current.click()} className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-500 hover:border-brand hover:text-brand ${size}`}>
            {images.length ? <ImagePlus size={22} /> : <UploadCloud size={22} />}Add{!images.length && ' photo'}</button>)}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden onChange={pick} />
      <p className="mt-2 text-xs text-slate-500">Drag photos here or click Add. JPG, PNG or WebP, up to 10 MB each (resized automatically).{multiple ? ` Up to ${max} images; the first is the main photo.` : ''}</p>
    </div>
  )
}
