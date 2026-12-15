import { useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import ProductGrid from '../components/ProductGrid.jsx'
import { EmptyState } from '../components/States.jsx'
import { useSeo } from '../hooks/useSeo.js'
import Pagination from '../components/Pagination.jsx'
import { useProductsPage, useCategories } from '../hooks/useCatalog.js'
import { PAGE_SIZE } from '../services/catalog.js'

const sorts = { relevance: 'Relevance', 'price-asc': 'Price: Low to High', 'price-desc': 'Price: High to Low', newest: 'Newest Arrivals', popular: 'Popularity', discount: 'Biggest Discount' }

export default function Products() {
  const { categories } = useCategories()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || '', cat = sp.get('category') || '', sort = sp.get('sort') || 'relevance'
  const maxPrice = Number(sp.get('max')) || 0, minRating = Number(sp.get('rating')) || 0
  const page = Math.max(1, parseInt(sp.get('page'), 10) || 1)
  const { items: list, total, loading, fetching, error, refetch } = useProductsPage({ q, category: cat, maxPrice, minRating, sort, page })
  // any filter change goes back to page 1
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); n.delete('page'); setSp(n, { replace: true }) }
  const goTo = (n) => { const x = new URLSearchParams(sp); n > 1 ? x.set('page', String(n)) : x.delete('page'); setSp(x); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // a page number beyond the end (old link, items deleted) falls back to the last page
  useEffect(() => { if (!loading && !error && total > 0 && page > lastPage) goTo(lastPage) }, [loading, error, total, page, lastPage]) // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = !!(q || cat || maxPrice || minRating)
  const catName = categories.find((c) => c.slug === cat)?.name
  // filtered / searched / paged lists are not separate pages for Google: they point back to the main listing
  useSeo({ title: q ? `Search: ${q}` : catName || 'All Products', description: catName ? `Buy ${catName} online or in store at RK MOBILE, Ghazipur. Genuine products at fair prices.` : 'Browse mobile phones, accessories, chargers, earphones, cases and more at RK MOBILE, Ghazipur.', noindex: !!(q || maxPrice || minRating || sort !== 'relevance' || page > 1), path: cat && !q ? `/products?category=${encodeURIComponent(cat)}` : '/products' })

  const Filters = (
    <div className="space-y-5 rounded-xl bg-white p-4 shadow-card">
      <div>
        <h3 className="mb-2 text-sm font-bold text-navy">Category</h3>
        <div className="space-y-1 text-sm">
          <button onClick={() => set('category', '')} className={!cat ? 'font-bold text-brand' : 'text-slate-600'}>All</button>
          {categories.map((c) => <div key={c.id}><button onClick={() => set('category', c.slug)} className={cat === c.slug ? 'font-bold text-brand' : 'text-slate-600 hover:text-brand'}>{c.name}</button></div>)}
        </div>
      </div>
      <div>
        <label htmlFor="max" className="mb-2 block text-sm font-bold text-navy">Max price</label>
        <select id="max" className="input" value={maxPrice} onChange={(e) => set('max', e.target.value === '0' ? '' : e.target.value)}>
          <option value="0">Any</option>{[200, 500, 1000, 2000, 5000, 15000].map((v) => <option key={v} value={v}>Up to ₹{v.toLocaleString('en-IN')}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="rt" className="mb-2 block text-sm font-bold text-navy">Rating</label>
        <select id="rt" className="input" value={minRating} onChange={(e) => set('rating', e.target.value === '0' ? '' : e.target.value)}>
          <option value="0">Any</option><option value="4">4★ & above</option><option value="3">3★ & above</option>
        </select>
      </div>
      <button className="btn btn-outline w-full" onClick={() => setSp({}, { replace: true })}>Clear filters</button>
    </div>
  )

  return (
    <div className="container-x py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h1">{q ? `Results for "${q}"` : cat ? categories.find((c) => c.slug === cat)?.name || 'Products' : 'All Products'}</h1>
          {!loading && !error && <p className="text-sm text-slate-500">{total} product{total === 1 ? '' : 's'}{total > PAGE_SIZE && ` · page ${page} of ${lastPage}`}</p>}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sort" className="sr-only">Sort</label>
          <select id="sort" className="input !w-auto" value={sort} onChange={(e) => set('sort', e.target.value === 'relevance' ? '' : e.target.value)}>
            {Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <details className="lg:hidden"><summary className="btn btn-outline cursor-pointer list-none"><SlidersHorizontal size={16} /> Filters</summary><div className="mt-3">{Filters}</div></details>
        <aside className="hidden lg:block">{Filters}</aside>
        <div>
          {error ? <EmptyState title="Something went wrong" text="Could not load products. Please check your connection." action={<button className="btn btn-primary" onClick={() => refetch()}>Try again</button>} /> : (
            <div className={fetching && !loading ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={fetching}>
            <ProductGrid products={list} loading={loading} cols="lg:grid-cols-3"
              empty={!filtered
                ? <EmptyState title="No products yet" text="Products will appear here as soon as the shop adds them." />
                : <EmptyState title="No products found" text="Try a different search or clear the filters." action={<Link to="/products" className="btn btn-primary">View all products</Link>} />} />
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={goTo} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
