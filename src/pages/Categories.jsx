import { Link } from 'react-router-dom'
import ImageBox from '../components/ImageBox.jsx'
import { EmptyState } from '../components/States.jsx'
import { useCategories, useCategoryCounts } from '../hooks/useCatalog.js'
import { useSeo } from '../hooks/useSeo.js'

export default function Categories() {
  useSeo({ title: 'Shop by Category', description: 'Smartphones, keypad phones, chargers, earphones, cases and more mobile accessories at RK MOBILE, Ghazipur.' })
  const { categories, loading } = useCategories()
  const { data: counts = {} } = useCategoryCounts()
  return (
    <div className="container-x py-6">
      <h1 className="h1">Shop by Category</h1>
      {loading ? <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-44 animate-pulse rounded-xl bg-slate-200" />)}</div>
        : !categories.length ? <div className="mt-5"><EmptyState title="No categories yet" /></div>
        : (
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">
          {categories.map((c) => {
            const n = counts[c.id] || 0
            return (
              <Link key={c.id} to={`/products?category=${c.slug}`} className="group overflow-hidden rounded-xl bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lg">
                <ImageBox src={c.image?.url} alt={c.name} icon={c.icon} tone={c.tone} className="h-28 sm:h-36" size={44} />
                <div className="p-4"><h2 className="font-bold text-navy">{c.name}</h2>
                  <p className="text-sm text-slate-500">{n} product{n === 1 ? '' : 's'}</p></div>
              </Link>
            )
          })}
        </div>)}
    </div>
  )
}
