import ProductCard from './ProductCard.jsx'
import { SkeletonGrid, EmptyState } from './States.jsx'
export default function ProductGrid({ products, loading, cols = 'lg:grid-cols-4', empty }) {
  if (loading) return <SkeletonGrid />
  if (!products.length) return empty || <EmptyState title="No products found" text="Try changing your filters." />
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${cols}`}>
      {products.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  )
}
