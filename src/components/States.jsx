import { PackageSearch } from 'lucide-react'
export const ProductSkeleton = () => (
  <div className="animate-pulse rounded-xl bg-white p-3 shadow-card">
    <div className="aspect-square rounded-lg bg-slate-200" />
    <div className="mt-3 h-4 w-3/4 rounded bg-slate-200" />
    <div className="mt-2 h-4 w-1/2 rounded bg-slate-200" />
    <div className="mt-4 h-9 rounded bg-slate-200" />
  </div>
)
export const SkeletonGrid = ({ n = 8 }) => (
  <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
    {Array.from({ length: n }).map((_, i) => <ProductSkeleton key={i} />)}
  </div>
)
export const EmptyState = ({ title = 'Nothing found', text, action }) => (
  <div className="flex flex-col items-center rounded-xl bg-white px-6 py-14 text-center shadow-card">
    <PackageSearch size={44} className="text-slate-400" />
    <h3 className="mt-3 text-lg font-semibold text-navy">{title}</h3>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)
