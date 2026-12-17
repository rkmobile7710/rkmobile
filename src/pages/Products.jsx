import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, LayoutGrid, List, SlidersHorizontal, ArrowDown } from 'lucide-react'
import ProductGrid from '../components/ProductGrid.jsx'
import FilterPanel from '../components/FilterPanel.jsx'
import FilterSheet from '../components/FilterSheet.jsx'
import ActiveFilters from '../components/ActiveFilters.jsx'
import NoResults from '../components/NoResults.jsx'
import RecentlyViewed from '../components/RecentlyViewed.jsx'
import { EmptyState } from '../components/States.jsx'
import { useSeo } from '../hooks/useSeo.js'
import { useCatalogue, useCategories } from '../hooks/useCatalog.js'
import { PAGE_SIZE } from '../services/catalog.js'
import { getIcon } from '../lib/icons.js'
import { recentSearches } from '../lib/recent.js'
import {
  SORTS, parseFilters, parseSort, parsePage, toParams, fixPrice, applyFilters, sortProducts, buildFacets,
  activeChips, removeChip, clearFilterFields, countActiveFilters, broaderSearches, EMPTY_FILTERS,
} from '../lib/shopFilters.js'

const VIEW_KEY = 'rk-listing-view'
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid' } catch { return 'grid' } }

function SidebarSkeleton() {
  return (
    <div className="animate-pulse space-y-5 rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-100" aria-hidden="true">
      {[5, 2, 4, 2].map((n, i) => (
        <div key={i}><div className="mb-3 h-4 w-1/3 rounded bg-slate-200" />{Array.from({ length: n }).map((_, j) => <div key={j} className="mb-2 h-3.5 rounded bg-slate-100" style={{ width: `${55 + ((i * 17 + j * 23) % 40)}%` }} />)}</div>
      ))}
    </div>
  )
}

export default function Products() {
  const { categories } = useCategories()
  const { products, loading, error, refetch } = useCatalogue()
  const [sp, setSp] = useSearchParams()
  const filters = useMemo(() => parseFilters(sp), [sp])
  const sort = parseSort(sp), page = parsePage(sp)
  const [view, setViewState] = useState(readView)
  const [sheet, setSheet] = useState(false)
  const resultsTop = useRef(null), filterBtn = useRef(null)

  // Always merge into the LATEST state (not the one from the render that created a callback), so a delayed price
  // update can never undo a brand or category that was changed in the meantime.
  const latest = useRef({ filters, sort }); latest.current = { filters, sort }
  const commit = (next, nextSort = latest.current.sort) => {
    const fixed = fixPrice(next)
    latest.current = { filters: fixed, sort: nextSort }
    setSp(toParams(fixed, { sort: nextSort }), { replace: true })      // any filter / sort change goes back to the first page
  }
  const patch = (p) => commit({ ...latest.current.filters, ...p })
  const setView = (v) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* ignore */ } }

  // ---- derived data (all in memory) ----
  const filtered = useMemo(() => applyFilters(products, filters), [products, filters])
  const sorted = useMemo(() => sortProducts(filtered, sort, filters.q), [filtered, sort, filters.q])
  const facets = useMemo(() => buildFacets(products, filters), [products, filters])
  const total = sorted.length
  const shown = sorted.slice(0, page * PAGE_SIZE)
  const remaining = total - shown.length
  const catName = categories.find((c) => c.slug === filters.category)?.name
  const chips = useMemo(() => activeChips(filters, { categoryName: catName }), [filters, catName])
  const activeCount = countActiveFilters(filters)
  const category = categories.find((c) => c.slug === filters.category)
  const CatIcon = category ? getIcon(category.icon) : null
  const topCategories = useMemo(() => {            // biggest categories of the whole shop (for "Browse categories" on the no-results screen)
    const n = {}; products.forEach((p) => { n[p.categorySlug] = (n[p.categorySlug] || 0) + 1 })
    return categories.filter((c) => n[c.slug] > 0).sort((a, b) => n[b.slug] - n[a.slug]).slice(0, 6)
  }, [products, categories])
  const recent = useMemo(() => (total === 0 && filters.q ? recentSearches.load() : []), [total, filters.q])

  const clearAll = () => commit(EMPTY_FILTERS)
  const loadMore = () => setSp(toParams(filters, { sort, page: page + 1 }), { replace: true })
  const scrollToResults = () => { const y = (resultsTop.current?.getBoundingClientRect().top || 0) + window.scrollY - 150; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }) }
  const closeSheet = () => { setSheet(false); requestAnimationFrame(() => filterBtn.current?.focus()) }
  const applySheet = (next) => { setSheet(false); commit({ ...next, q: latest.current.filters.q }); requestAnimationFrame(scrollToResults) }

  // Filtered / searched / sorted lists are not separate pages for Google: they point back to the main listing.
  const plain = !filters.q && !filters.brands.length && !filters.min && !filters.max && !filters.rating && !filters.inStock && !filters.discount
  useSeo({
    title: filters.q ? `Search: ${filters.q}` : catName || 'All Products',
    description: catName ? `Buy ${catName} online or in store at RK MOBILE, Ghazipur. Genuine products at fair prices.` : 'Browse mobile phones, accessories, chargers, earphones, cases and more at RK MOBILE, Ghazipur.',
    noindex: !plain || sort !== 'relevance' || page > 1,
    path: filters.category && !filters.q ? `/products?category=${encodeURIComponent(filters.category)}` : '/products',
  })

  const heading = filters.q ? `Results for “${filters.q}”` : catName || 'All Products'
  const hrefFor = (slug) => `/products${(() => { const s = toParams({ ...filters, category: slug }, { sort }).toString(); return s ? '?' + s : '' })()}`

  return (
    <div className="container-x py-5 sm:py-6">
      {/* ---------- header ---------- */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-slate-800 to-blue-900 px-5 py-6 text-white shadow-card sm:px-8 sm:py-8">
        <span className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-brand/30 blur-3xl" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-accent/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-white/60">
              <Link to="/" className="-my-1.5 py-1.5 hover:text-white">Home</Link><ChevronRight size={12} aria-hidden="true" />
              {category || filters.q ? <><Link to="/products" className="-my-1.5 py-1.5 hover:text-white">Products</Link><ChevronRight size={12} aria-hidden="true" /><span className="truncate text-white/90" aria-current="page">{filters.q ? 'Search' : catName}</span></> : <span className="text-white/90" aria-current="page">Products</span>}
            </nav>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{heading}</h1>
            <p className="mt-1.5 text-sm text-white/70">
              {loading ? 'Loading products…' : error ? 'Products could not be loaded' : filters.q ? `${total} product${total === 1 ? '' : 's'} match your search` : 'Genuine mobiles & accessories from RK MOBILE, Ghazipur'}
            </p>
          </div>
          {!loading && !error && (
            <div className="flex shrink-0 flex-col items-center rounded-2xl bg-white/10 px-4 py-2.5 text-center ring-1 ring-white/15 backdrop-blur sm:px-6">
              {CatIcon && <CatIcon size={18} className="mb-0.5 text-accent" aria-hidden="true" />}
              <span className="text-2xl font-extrabold leading-none sm:text-3xl" data-testid="product-count">{total}</span>
              <span className="mt-1 text-[11px] font-medium uppercase tracking-wider text-white/70">product{total === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>
      </header>

      {/* ---------- category navigation ---------- */}
      {categories.length > 0 && (
        <nav aria-label="Product categories" className="relative mt-4">
          <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            {[{ id: 'all', slug: '', name: 'All' }, ...categories].map((c) => {
              const n = c.slug ? facets.categories[c.slug] || 0 : Object.values(facets.categories).reduce((s, x) => s + x, 0)
              const on = filters.category === c.slug
              const dead = !loading && !on && n === 0
              const cls = `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition ${on ? 'border-brand bg-brand text-white shadow-sm' : dead ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300' : 'border-slate-200 bg-white text-slate-700 hover:border-brand hover:text-brand'}`
              return (
                <li key={c.id} className="shrink-0">
                  {dead ? <span className={cls} aria-disabled="true">{c.name}</span>
                    : <Link to={hrefFor(c.slug)} replace aria-current={on ? 'true' : undefined} className={cls}>{c.name}{!loading && <span className={`text-xs ${on ? 'text-white' : 'text-slate-500'}`}>{n}</span>}</Link>}
                </li>
              )
            })}
          </ul>
        </nav>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[250px_1fr]">
        {/* ---------- desktop filters ---------- */}
        <aside className="hidden lg:block" aria-label="Filters">
          {loading ? <SidebarSkeleton /> : (
            <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto rounded-2xl bg-white p-4 shadow-card ring-1 ring-slate-100">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-navy"><SlidersHorizontal size={16} /> Filters{activeCount > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{activeCount}</span>}</h2>
                <button type="button" onClick={() => commit(clearFilterFields(filters))} disabled={activeCount === 0} className="text-xs font-semibold text-brand hover:underline disabled:cursor-not-allowed disabled:text-slate-300 disabled:no-underline">Clear filters</button>
              </div>
              <FilterPanel value={filters} facets={facets} categories={categories} onChange={patch} idp="side" priceDebounce={600} />
            </div>
          )}
        </aside>

        <div className="min-w-0" ref={resultsTop}>
          {/* ---------- toolbar ---------- */}
          {!error && (
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="order-first w-full text-sm text-slate-500 sm:order-none sm:w-auto sm:flex-1" data-testid="result-summary">
                {loading ? 'Loading…' : total === 0 ? 'No products' : <>Showing <strong className="text-navy">{shown.length}</strong> of <strong className="text-navy">{total}</strong> product{total === 1 ? '' : 's'}</>}
              </p>
              <button ref={filterBtn} type="button" onClick={() => setSheet(true)} disabled={loading} aria-haspopup="dialog" className="btn btn-outline relative !px-3.5 lg:hidden">
                <SlidersHorizontal size={16} /> Filters{activeCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white" aria-label={`${activeCount} active`}>{activeCount}</span>}
              </button>
              <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none">
                <label htmlFor="sort" className="hidden text-sm text-slate-500 sm:block">Sort by</label>
                <select id="sort" aria-label="Sort products" className="input min-w-0 flex-1 sm:!w-auto sm:flex-none" value={sort} onChange={(e) => commit(latest.current.filters, e.target.value)}>
                  {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <div role="group" aria-label="Layout" className="flex shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-white">
                  {[['grid', LayoutGrid, 'Grid view'], ['list', List, 'List view']].map(([v, Icon, label]) => (
                    <button key={v} type="button" aria-label={label} aria-pressed={view === v} title={label} onClick={() => setView(v)}
                      className={`flex h-[42px] w-10 items-center justify-center transition ${view === v ? 'bg-brand text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-brand'}`}><Icon size={18} /></button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(loading || total > 0) && <ActiveFilters chips={chips} onRemove={(id) => commit(removeChip(latest.current.filters, id))} onClear={clearAll} className="mb-4" />}

          {/* ---------- results ---------- */}
          {error ? <EmptyState title="Something went wrong" text="Could not load products. Please check your connection." action={<button className="btn btn-primary" onClick={() => refetch()}>Try again</button>} />
            : !loading && products.length === 0 ? <EmptyState title="No products yet" text="Products will appear here as soon as the shop adds them." action={<Link to="/" className="btn btn-primary">Back to home</Link>} />
            : !loading && total === 0 ? (
              <NoResults q={filters.q} chips={chips} onRemove={(id) => commit(removeChip(latest.current.filters, id))} onClear={clearAll}
                broader={broaderSearches(products, filters.q)} recent={recent} onSearchWord={(w) => commit({ ...latest.current.filters, q: w })}
                categories={topCategories} />
            ) : (
              <div className="results-in">
                <ProductGrid products={shown} loading={loading} view={view} cols="lg:grid-cols-3 xl:grid-cols-4" skeletons={8} />
                {!loading && total > PAGE_SIZE && (
                  <div className="mt-8 flex flex-col items-center gap-3">
                    <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-200" role="presentation"><div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${(shown.length / total) * 100}%` }} /></div>
                    <p className="text-sm text-slate-500">You’ve seen {shown.length} of {total} products</p>
                    {remaining > 0 && <button type="button" onClick={loadMore} className="btn btn-primary min-w-[200px]" data-testid="load-more"><ArrowDown size={16} /> Load More ({Math.min(PAGE_SIZE, remaining)} of {remaining} left)</button>}
                  </div>
                )}
              </div>
            )}
          <p className="sr-only" aria-live="polite">{!loading && !error ? `${total} product${total === 1 ? '' : 's'} found${shown.length < total ? `, showing ${shown.length}` : ''}` : ''}</p>
        </div>
      </div>

      <RecentlyViewed />

      {sheet && <FilterSheet products={products} categories={categories} applied={filters} onApply={applySheet} onClose={closeSheet} />}
    </div>
  )
}
