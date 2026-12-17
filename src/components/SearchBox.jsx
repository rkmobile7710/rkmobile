import { Fragment, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search, Clock, Tag, LayoutGrid, BadgeCheck, X } from 'lucide-react'
import { useCatalogue, useCategories } from '../hooks/useCatalog.js'
import ImageBox from './ImageBox.jsx'
import { formatPrice } from '../lib/utils.js'
import { suggest, highlight } from '../lib/shopFilters.js'
import { recentSearches } from '../lib/recent.js'

const Hit = ({ text, q }) => highlight(text, q).map((x, i) => (x.hit ? <mark key={i} className="rounded-sm bg-amber-100 px-0 text-inherit">{x.text}</mark> : <Fragment key={i}>{x.text}</Fragment>))
const Head = ({ children, action }) => (
  <li className="flex items-center justify-between px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500" role="presentation">{children}{action}</li>
)

// Search field with live suggestions. Matching runs in the browser on the cached catalogue (the same data the results page uses),
// so suggestions appear as you type with no request per keystroke. Empty box: recent searches + popular categories.
export default function SearchBox({ className = '', placeholder = 'Search chargers, earbuds, cables…', onDone }) {
  const nav = useNavigate()
  const loc = useLocation()
  const id = useId()
  const box = useRef(null), input = useRef(null)
  const urlQ = loc.pathname === '/products' ? new URLSearchParams(loc.search).get('q') || '' : ''
  const [q, setQ] = useState(urlQ)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [recent, setRecent] = useState([])
  const [used, setUsed] = useState(false)                 // the catalogue is only fetched once the shopper first uses the box
  const { categories } = useCategories()
  const { products, loading, error } = useCatalogue({ enabled: used })

  // the box mirrors the page: it shows the search of the results page and empties on other pages
  useEffect(() => { setQ(urlQ); setActive(-1) }, [urlQ, loc.pathname])

  useEffect(() => {
    const h = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h); document.addEventListener('touchstart', h)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('touchstart', h) }
  }, [])

  const typed = q.trim()
  const deferred = useDeferredValue(typed)
  const found = useMemo(() => (deferred.length >= 2 ? suggest(products, categories, deferred) : null), [products, categories, deferred])
  const searching = typed.length >= 2
  const cats = searching ? found?.categories || [] : categories.slice(0, 6)
  const brands = searching ? found?.brands || [] : []
  const prods = searching ? found?.products || [] : []

  // one flat list drives both the rendering and the arrow-key navigation
  const items = useMemo(() => {
    const out = []
    if (!typed) recent.forEach((r) => out.push({ k: 'r' + r, type: 'recent', label: r, to: `/products?q=${encodeURIComponent(r)}` }))
    cats.forEach((c) => out.push({ k: 'c' + c.id, type: 'cat', label: c.name, to: `/products?category=${c.slug}` }))
    brands.forEach((b) => out.push({ k: 'b' + b, type: 'brand', label: b, to: `/products?brand=${encodeURIComponent(b)}` }))
    prods.forEach((p) => out.push({ k: 'p' + p.id, type: 'product', label: p.name, to: `/products/${p.id}`, p }))
    return out
  }, [typed, recent, cats, brands, prods])

  const go = (to, remember) => {
    if (remember) setRecent(recentSearches.push(remember))
    setOpen(false); setActive(-1); onDone?.(); nav(to)
  }
  const searchAll = (t) => go(t ? `/products?q=${encodeURIComponent(t)}` : '/products', t)
  const submit = (e) => {
    e.preventDefault()
    const pick = items[active]
    if (pick) return go(pick.to, pick.type === 'recent' ? pick.label : null)
    searchAll(typed)
  }
  const clear = () => {
    setQ(''); setActive(-1); input.current?.focus()
    if (loc.pathname === '/products' && urlQ) { const sp = new URLSearchParams(loc.search); sp.delete('q'); sp.delete('page'); nav(`/products${sp.toString() ? '?' + sp : ''}`, { replace: true }) }
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { setOpen(false); setActive(-1) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % Math.max(items.length, 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)) }
  }
  const optId = (i) => `${id}-o${i}`
  const row = (it, idx, icon, extra) => (
    <li key={it.k} id={optId(idx)} role="option" aria-selected={active === idx} className={`flex items-center ${active === idx ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
      <button type="button" tabIndex={-1} onMouseEnter={() => setActive(idx)} onClick={() => go(it.to, it.type === 'recent' ? it.label : null)}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left text-sm">
        {icon}<span className="min-w-0 flex-1 truncate text-ink">{it.type === 'recent' ? it.label : <Hit text={it.label} q={typed} />}</span>{extra}
      </button>
      {it.type === 'recent' && (
        <button type="button" tabIndex={-1} aria-label={`Remove “${it.label}” from recent searches`} onMouseDown={(e) => e.preventDefault()}
          onClick={() => setRecent(recentSearches.remove(it.label))} className="mr-2 rounded-full p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-600"><X size={14} /></button>
      )}
    </li>
  )
  let idx = -1
  const show = open && (items.length > 0 || searching)
  const noMatch = searching && !loading && !error && !prods.length && !cats.length && !brands.length

  return (
    <div ref={box} className={`relative ${className}`}>
      <form onSubmit={submit} role="search" className="flex overflow-hidden rounded-lg bg-white ring-2 ring-transparent transition focus-within:ring-accent">
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }} onFocus={() => { setRecent(recentSearches.load()); setUsed(true); setOpen(true) }} onKeyDown={onKey}
          placeholder={placeholder} aria-label="Search products" role="combobox" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={active >= 0 ? optId(active) : undefined} autoComplete="off" enterKeyHint="search"
          className="min-w-0 flex-1 border-0 bg-transparent px-4 py-2.5 text-sm text-ink outline-none placeholder:text-slate-500" />
        {q && <button type="button" aria-label="Clear search" onClick={clear} className="px-2 text-slate-500 hover:text-slate-600"><X size={16} /></button>}
        <button className="bg-accent px-4 text-navy transition hover:bg-amber-400" aria-label="Search"><Search size={18} /></button>
      </form>
      {show && (
        <ul id={id} role="listbox" aria-label="Search suggestions" className="results-in absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl bg-white py-2 shadow-lift ring-1 ring-slate-200">
          {!typed && recent.length > 0 && <Head action={<button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setRecent(recentSearches.clear())} className="font-semibold normal-case tracking-normal text-brand hover:underline">Clear all</button>}>Recent searches</Head>}
          {!typed && recent.map((r) => { idx++; return row(items[idx], idx, <Clock size={16} className="shrink-0 text-slate-500" />) })}
          {cats.length > 0 && <Head>{searching ? 'Categories' : 'Popular categories'}</Head>}
          {cats.map(() => { idx++; return row(items[idx], idx, <LayoutGrid size={16} className="shrink-0 text-brand" />, <span className="text-xs text-slate-500">Category</span>) })}
          {brands.length > 0 && <Head>Brands</Head>}
          {brands.map(() => { idx++; return row(items[idx], idx, <BadgeCheck size={16} className="shrink-0 text-brand" />, <span className="text-xs text-slate-500">Brand</span>) })}
          {searching && <Head>Products</Head>}
          {searching && loading && !prods.length && <li role="presentation" className="px-4 py-2 text-sm text-slate-500">Searching…</li>}
          {searching && error && <li role="presentation" className="px-4 py-2 text-sm text-slate-500">Suggestions are unavailable right now. Press Enter to search.</li>}
          {prods.map((p) => { idx++; return row(items[idx], idx,
            <ImageBox src={p.images[0]?.url} alt="" icon={p.icon} tone={p.tone} className="h-10 w-10 shrink-0 rounded-md" size={16} />,
            <span className="shrink-0 text-right"><span className="block text-sm font-semibold text-navy">{formatPrice(p.price)}</span>{p.stock <= 0 && <span className="block text-[10px] font-semibold text-red-600">Out of stock</span>}</span>) })}
          {noMatch && <li role="presentation" className="px-4 py-3 text-sm text-slate-500">No matches for “{typed}”. Try a different word, or press Enter to search all products.</li>}
          {searching && (
            <li role="presentation" className="mt-1 border-t border-slate-100">
              <button type="button" tabIndex={-1} onClick={() => searchAll(typed)} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-slate-50">
                <Tag size={15} /> See all results for “{typed}”{found?.total > 0 && <span className="font-normal text-slate-500">({found.total})</span>}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
