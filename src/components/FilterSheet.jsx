import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import Overlay from './Overlay.jsx'
import FilterPanel from './FilterPanel.jsx'
import { applyFilters, buildFacets, clearFilterFields, countActiveFilters, fixPrice } from '../lib/shopFilters.js'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, [tabindex]:not([tabindex="-1"])'

// Mobile filter bottom sheet. Edits go to a draft; nothing changes on the page until "Apply Filters".
// Counts and the result total update live from the draft, so the shopper sees what Apply will give.
export default function FilterSheet({ products, categories, applied, onApply, onClose }) {
  const [draft, setDraft] = useState(applied)
  const box = useRef(null), closeBtn = useRef(null)
  const facets = useMemo(() => buildFacets(products, draft), [products, draft])
  const total = useMemo(() => applyFilters(products, draft).length, [products, draft])
  const active = countActiveFilters(draft)
  useEffect(() => { closeBtn.current?.focus() }, [])

  const trap = (e) => {
    if (e.key !== 'Tab' || !box.current) return
    const els = [...box.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null)
    if (!els.length) return
    const first = els[0], last = els[els.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return (
    <Overlay onClose={onClose} className="lg:hidden">
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="fs-title" onKeyDown={trap} data-testid="filter-sheet"
        className="sheet-in flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl">
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-300" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 id="fs-title" className="text-lg font-bold text-navy">Filters{active > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 align-middle text-xs font-bold text-white">{active}</span>}</h2>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close filters" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 active:scale-90"><X size={20} /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <FilterPanel value={draft} facets={facets} categories={categories} idp="sheet" roomy onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        </div>
        <div className="flex gap-3 border-t border-slate-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" className="btn btn-outline flex-1" disabled={active === 0} onClick={() => setDraft((d) => clearFilterFields(d))}>Clear Filters</button>
          <button type="button" className="btn btn-primary flex-[1.4]" onClick={() => onApply(fixPrice(draft))}>
            Apply Filters<span className="text-xs font-medium text-white/80">· {total} result{total === 1 ? '' : 's'}</span>
          </button>
        </div>
      </div>
    </Overlay>
  )
}
