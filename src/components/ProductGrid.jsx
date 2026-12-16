import ProductCard from './ProductCard.jsx'
import { SkeletonGrid, EmptyState } from './States.jsx'
// `view="list"` shows the same cards as full-width rows (listing page toggle).
export default function ProductGrid({ products, loading, cols = 'lg:grid-cols-4', empty, view = 'grid', skeletons = 8 }) {
  if (loading) return <SkeletonGrid n={skeletons} cols={cols} view={view} />
  if (!products.length) return empty || <EmptyState title="No products found" text="Try changing your filters." />
  return (
    <div className={view === 'list' ? 'grid grid-cols-1 gap-3' : `grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${cols}`}>
      {products.map((p) => <ProductCard key={p.id} product={p} layout={view} />)}
    </div>
  )
}
