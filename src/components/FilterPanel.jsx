import { useEffect, useState } from 'react'
import { PRICE_PRESETS, RATING_STEPS, DISCOUNT_STEPS } from '../lib/shopFilters.js'

// The filter controls. The desktop sidebar and the mobile sheet both render this; they differ only in what `onChange`
// does (apply at once vs. edit a draft) and in `roomy` (bigger tap targets on phones).
// `value` is a filters object (see lib/shopFilters.js), `facets` the counts for it, `onChange(patch)` receives only what changed,
// so changing one filter can never reset another.

function Group({ title, children }) {
  return (
    <div role="group" aria-label={title} className="border-t border-slate-100 py-4 first:border-0 first:pt-0 last:pb-0">
      <h3 className="mb-2 text-sm font-bold text-navy">{title}</h3>
      {children}
    </div>
  )
}
function Opt({ type, name, checked, disabled, onChange, label, count, roomy }) {
  return (
    <label className={`flex items-center gap-2.5 rounded-lg px-1.5 text-sm transition-colors ${roomy ? 'min-h-[44px]' : 'min-h-[34px]'} ${disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer hover:bg-slate-50'}`}>
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="h-4 w-4 shrink-0 accent-brand" />
      <span className={`min-w-0 flex-1 truncate ${checked ? 'font-semibold text-navy' : 'text-slate-700'}`}>{label}</span>
      {count != null && <span className="text-xs tabular-nums text-slate-500">{count}</span>}
    </label>
  )
}

const digits = (v) => v.replace(/\D/g, '').slice(0, 7)

function PriceFilter({ min, max, lo, hi, onChange, debounce, roomy, idp }) {
  const [a, setA] = useState(min ? String(min) : '')
  const [b, setB] = useState(max ? String(max) : '')
  useEffect(() => { setA(min ? String(min) : ''); setB(max ? String(max) : '') }, [min, max])   // chip removed / filters cleared elsewhere
  // `final` (blur / Enter) swaps a reversed range; while typing, a reversed range simply waits.
  const push = (x, y, final) => {
    let mn = Number(x) || 0, mx = Number(y) || 0
    if (mn && mx && mn > mx) { if (!final) return;[mn, mx] = [mx, mn]; setA(String(mn)); setB(String(mx)) }
    if (mn !== min || mx !== max) onChange({ min: mn, max: mx })
  }
  const edit = (x, y) => { setA(x); setB(y); if (!debounce) push(x, y, false) }
  useEffect(() => {
    if (!debounce) return
    const t = setTimeout(() => push(a, b, false), debounce)
    return () => clearTimeout(t)
  }, [a, b]) // eslint-disable-line react-hooks/exhaustive-deps
  const key = (e) => { if (e.key === 'Enter') { e.preventDefault(); push(a, b, true) } }
  const presets = PRICE_PRESETS.filter((p) => (p.max ? lo <= p.max : true) && hi >= p.min)
  const field = `input !pl-7 ${roomy ? '!py-3' : ''}`
  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500" aria-hidden="true">₹</span>
          <input id={`${idp}-min`} aria-label="Minimum price in rupees" inputMode="numeric" autoComplete="off" placeholder={`Min ${lo || 0}`} className={field}
            value={a} onChange={(e) => edit(digits(e.target.value), b)} onBlur={() => push(a, b, true)} onKeyDown={key} />
        </div>
        <span className="text-slate-500" aria-hidden="true">–</span>
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500" aria-hidden="true">₹</span>
          <input id={`${idp}-max`} aria-label="Maximum price in rupees" inputMode="numeric" autoComplete="off" placeholder={`Max ${hi || 0}`} className={field}
            value={b} onChange={(e) => edit(a, digits(e.target.value))} onBlur={() => push(a, b, true)} onKeyDown={key} />
        </div>
      </div>
      {presets.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {presets.map((p) => {
            const on = min === p.min && max === p.max
            return <button key={p.label} type="button" aria-pressed={on} onClick={() => onChange(on ? { min: 0, max: 0 } : { min: p.min, max: p.max })}
              className={`rounded-full border px-2.5 text-xs font-medium transition ${roomy ? 'py-2' : 'py-1'} ${on ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-brand hover:text-brand'}`}>{p.label}</button>
          })}
        </div>
      )}
    </div>
  )
}

export default function FilterPanel({ value: f, facets, categories, onChange, idp = 'fp', roomy = false, priceDebounce = 0 }) {
  const [allBrands, setAllBrands] = useState(false)
  const catTotal = Object.values(facets.categories).reduce((s, n) => s + n, 0)
  const brandList = facets.allBrands
  const BRAND_LIMIT = 6
  const brandsShown = allBrands ? brandList : brandList.filter((b, i) => i < BRAND_LIMIT || f.brands.includes(b))
  const toggleBrand = (b) => onChange({ brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b] })

  return (
    <div>
      {categories.length > 0 && (
        <Group title="Category">
          <Opt roomy={roomy} type="radio" name={`${idp}-cat`} checked={!f.category} onChange={() => onChange({ category: '' })} label="All categories" count={catTotal} />
          {categories.map((c) => {
            const n = facets.categories[c.slug] || 0
            return <Opt key={c.id} roomy={roomy} type="radio" name={`${idp}-cat`} checked={f.category === c.slug} disabled={!n && f.category !== c.slug} onChange={() => onChange({ category: c.slug })} label={c.name} count={n} />
          })}
        </Group>
      )}

      <Group title="Price">
        <PriceFilter min={f.min} max={f.max} lo={facets.minPrice} hi={facets.maxPrice} onChange={onChange} debounce={priceDebounce} roomy={roomy} idp={idp} />
      </Group>

      {brandList.length >= 2 && (
        <Group title="Brand">
          {brandsShown.map((b) => <Opt key={b} roomy={roomy} type="checkbox" checked={f.brands.includes(b)} disabled={!facets.brands[b] && !f.brands.includes(b)} onChange={() => toggleBrand(b)} label={b} count={facets.brands[b] || 0} />)}
          {brandList.length > BRAND_LIMIT && (
            <button type="button" onClick={() => setAllBrands((v) => !v)} aria-expanded={allBrands} className="mt-1 px-1.5 py-1 text-xs font-semibold text-brand hover:underline">
              {allBrands ? 'Show fewer' : `Show all ${brandList.length} brands`}
            </button>
          )}
        </Group>
      )}

      {facets.hasRatings && (
        <Group title="Customer rating">
          <Opt roomy={roomy} type="radio" name={`${idp}-rt`} checked={!f.rating} onChange={() => onChange({ rating: 0 })} label="Any rating" />
          {RATING_STEPS.map((n) => <Opt key={n} roomy={roomy} type="radio" name={`${idp}-rt`} checked={f.rating === n} disabled={!facets.ratings[n] && f.rating !== n} onChange={() => onChange({ rating: n })}
            label={<>{n}<span className="text-accent">★</span> &amp; above</>} count={facets.ratings[n]} />)}
        </Group>
      )}

      <Group title="Availability">
        <Opt roomy={roomy} type="checkbox" checked={f.inStock} disabled={!facets.inStock && !f.inStock} onChange={() => onChange({ inStock: !f.inStock })} label="In stock only" count={facets.inStock} />
      </Group>

      {facets.hasDiscounts && (
        <Group title="Discount">
          <Opt roomy={roomy} type="radio" name={`${idp}-ds`} checked={!f.discount} onChange={() => onChange({ discount: 0 })} label="Any discount" />
          {DISCOUNT_STEPS.filter((n) => facets.discounts[n] > 0 || f.discount === n).map((n) => (
            <Opt key={n} roomy={roomy} type="radio" name={`${idp}-ds`} checked={f.discount === n} onChange={() => onChange({ discount: n })} label={`${n}% off or more`} count={facets.discounts[n]} />
          ))}
        </Group>
      )}
    </div>
  )
}
