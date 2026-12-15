import { useEffect, useLayoutEffect, useRef } from 'react'
import { X, AlertTriangle, ImagePlus } from 'lucide-react'
import { useAdmin } from '../context/AdminContext.jsx'
import { validateImage } from '../../services/storage.js'

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-navy">{title}</h1>{subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
)

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-navy">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100"><X size={20} /></button></div>
        {children}
      </div>
    </div>
  )
}

export const ConfirmDialog = ({ title, text, confirmText = 'Delete', onConfirm, onClose }) => (
  <Modal title={title} onClose={onClose}>
    <div className="flex gap-3"><AlertTriangle className="shrink-0 text-red-500" /><p className="text-sm text-slate-600">{text}</p></div>
    <div className="mt-5 flex justify-end gap-2">
      <button className="btn btn-outline" onClick={onClose}>Cancel</button>
      <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => { onConfirm(); onClose() }}>{confirmText}</button>
    </div>
  </Modal>
)

export const Field = ({ label, error, children, hint }) => (
  <label className="block"><span className="mb-1 block text-sm font-medium text-ink">{label}</span>{children}
    {hint && !error && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>
)

export const Toggle = ({ checked, onChange, label }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-slate-300'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
)

const statusCls = { Pending: 'bg-amber-100 text-amber-800', Confirmed: 'bg-blue-100 text-blue-800', Processing: 'bg-indigo-100 text-indigo-800', 'Ready for Pickup': 'bg-teal-100 text-teal-800', Shipped: 'bg-purple-100 text-purple-800', Delivered: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800', approved: 'bg-green-100 text-green-800', hidden: 'bg-slate-200 text-slate-700' }
export const StatusBadge = ({ s }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusCls[s] || 'bg-slate-100'}`}>{s}</span>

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
export const Th = ({ children }) => <th className="whitespace-nowrap bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</th>
export const Td = ({ children, className = '' }) => <td className={`border-t border-slate-100 px-4 py-3 ${className}`}>{children}</td>
export const Empty = ({ text }) => <div className="rounded-xl bg-white p-10 text-center text-sm text-slate-500 shadow-card">{text}</div>

// Picks images and previews them locally. Files are uploaded to Supabase Storage when the form is saved.
// Items are either existing ({ id?, path, url }) or new ({ url: blob preview, file }).
export function ImageUploader({ images, onChange, multiple = true, max = 6 }) {
  const { notify } = useAdmin(); const ref = useRef()
  const pick = (e) => {
    const good = []
    for (const f of Array.from(e.target.files)) {
      const problem = validateImage(f)
      if (problem) { notify(`${f.name}: ${problem}`, 'err'); continue }
      good.push({ url: URL.createObjectURL(f), name: f.name, file: f })
    }
    onChange(multiple ? [...images, ...good].slice(0, max) : good.slice(0, 1)); e.target.value = ''
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {images.map((im, i) => (
          <div key={im.url} className="relative h-20 w-20 overflow-hidden rounded-lg border">
            <img src={im.url} alt={im.name || `Image ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && multiple && <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-center text-[10px] text-white">Main</span>}
            <button type="button" aria-label="Remove image" onClick={() => onChange(images.filter((_, n) => n !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button>
          </div>))}
        {(multiple ? images.length < max : !images.length) && (
          <button type="button" onClick={() => ref.current.click()} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand hover:text-brand"><ImagePlus size={20} />Add</button>)}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden onChange={pick} />
      <p className="mt-1 text-xs text-slate-400">JPG, PNG or WebP, up to 10 MB each (resized automatically).{multiple ? ` Up to ${max} images; the first is the main photo.` : ''}</p>
    </div>
  )
}
