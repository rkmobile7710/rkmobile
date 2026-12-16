import { useMemo, useState } from 'react'
import { History } from 'lucide-react'
import ProductCard from './ProductCard.jsx'
import SectionHeader from './SectionHeader.jsx'
import { ProductSkeleton } from './States.jsx'
import { useProductsByIds } from '../hooks/useCatalog.js'
import { recentlyViewed } from '../lib/recent.js'

// Products this shopper opened recently. Only the ids live in localStorage; name, price and stock are always fetched fresh,
// so a product that was unpublished or deleted just disappears from the row. Renders nothing when there is no history.
export default function RecentlyViewed({ excludeId, className = 'mt-12' }) {
  const [ids, setIds] = useState(() => recentlyViewed.load().filter((id) => id !== excludeId).slice(0, 10))
  const { products, loading } = useProductsByIds(ids)
  const list = useMemo(() => { const by = new Map(products.map((p) => [p.id, p])); return ids.map((id) => by.get(id)).filter(Boolean) }, [ids, products])
  if (!ids.length || (!loading && !list.length)) return null
  return (
    <section aria-label="Recently viewed products" className={className} data-testid="recently-viewed">
      <div className="relative">
        <SectionHeader title="Recently Viewed" subtitle="Pick up where you left off" icon={History} />
        <button type="button" onClick={() => { recentlyViewed.clear(); setIds([]) }} className="absolute bottom-1 right-0 hidden text-xs font-semibold text-slate-400 hover:text-red-600 sm:block">Clear history</button>
      </div>
      <div className="snap-row -mx-4 flex gap-3 overflow-x-auto px-4 pb-3 no-scrollbar sm:-mx-6 sm:gap-4 sm:px-6 lg:mx-0 lg:px-0">
        {loading && !list.length
          ? ids.slice(0, 4).map((id) => <div key={id} className="w-44 shrink-0 sm:w-56"><ProductSkeleton /></div>)
          : list.map((p) => <div key={p.id} className="w-44 shrink-0 sm:w-56"><ProductCard product={p} /></div>)}
      </div>
    </section>
  )
}
