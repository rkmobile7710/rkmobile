import { Link } from 'react-router-dom'
import { SearchX, Clock } from 'lucide-react'
import ActiveFilters from './ActiveFilters.jsx'

// Shown when the search / filters match nothing: says why, lets the shopper undo each filter, and offers ways forward.
export default function NoResults({ q, chips, onRemove, onClear, broader, recent, categories, onSearchWord }) {
  const filtersOnly = chips.filter((c) => c.id !== 'q')
  return (
    <div className="results-in rounded-2xl bg-white px-5 py-10 text-center shadow-card ring-1 ring-slate-100 sm:px-10" data-testid="no-results">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-500"><SearchX size={32} /></span>
      <h2 className="mt-4 text-xl font-bold text-navy">{q ? <>No results for “{q}”</> : 'No products match your filters'}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
        {q ? (filtersOnly.length ? 'Check the spelling, try fewer or more general words, or remove a filter.' : 'Check the spelling and try fewer or more general words.') : 'Try removing a filter or widening the price range.'}
      </p>

      {chips.length > 0 && (
        <div className="mt-5 flex flex-col items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Applied</p>
          <ActiveFilters chips={chips} onRemove={onRemove} className="justify-center" />
        </div>
      )}

      {broader.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Try searching for</p>
          <div className="flex flex-wrap justify-center gap-2">
            {broader.map((b) => <button key={b.term} type="button" onClick={() => onSearchWord(b.term)} className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-brand hover:text-brand">{b.term} <span className="text-xs text-slate-500">({b.n})</span></button>)}
          </div>
        </div>
      )}
      {recent.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Your recent searches</p>
          <div className="flex flex-wrap justify-center gap-2">
            {recent.slice(0, 5).map((r) => <button key={r} type="button" onClick={() => onSearchWord(r)} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-blue-50 hover:text-brand"><Clock size={13} />{r}</button>)}
          </div>
        </div>
      )}
      {categories.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Browse categories</p>
          <div className="flex flex-wrap justify-center gap-2">
            {categories.map((c) => <Link key={c.id} to={`/products?category=${c.slug}`} className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-brand hover:text-brand">{c.name}</Link>)}
          </div>
        </div>
      )}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {chips.length > 0 && <button type="button" className="btn btn-primary" onClick={onClear}>Clear all filters</button>}
        <Link to="/products" className="btn btn-outline">View all products</Link>
      </div>
    </div>
  )
}
