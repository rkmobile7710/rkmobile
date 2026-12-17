import { PackageSearch } from 'lucide-react'
export const ProductSkeleton = () => (
  <div className="animate-pulse rounded-2xl bg-white p-2.5 shadow-card ring-1 ring-slate-100">
    <div className="aspect-square rounded-xl bg-slate-200" />
    <div className="mt-3 h-3 w-1/3 rounded bg-slate-200" />
    <div className="mt-2 h-4 w-3/4 rounded bg-slate-200" />
    <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
    <div className="mt-3 h-5 w-2/5 rounded bg-slate-200" />
    <div className="mt-4 h-10 rounded-lg bg-slate-200" />
  </div>
)
export const ProductRowSkeleton = () => (
  <div className="flex animate-pulse gap-3 rounded-2xl bg-white p-2.5 shadow-card ring-1 ring-slate-100 sm:gap-4">
    <div className="aspect-square w-32 shrink-0 rounded-xl bg-slate-200 sm:w-48" />
    <div className="flex-1 pt-2">
      <div className="h-3 w-1/4 rounded bg-slate-200" /><div className="mt-3 h-4 w-3/4 rounded bg-slate-200" /><div className="mt-3 h-3 w-1/3 rounded bg-slate-200" />
      <div className="mt-4 h-5 w-1/4 rounded bg-slate-200" /><div className="mt-6 h-10 w-full rounded-lg bg-slate-200 sm:max-w-[220px]" />
    </div>
  </div>
)
export const SkeletonGrid = ({ n = 8, cols = 'lg:grid-cols-4', view = 'grid' }) => view === 'list' ? (
  <div className="grid grid-cols-1 gap-3" aria-hidden="true">{Array.from({ length: Math.min(n, 5) }).map((_, i) => <ProductRowSkeleton key={i} />)}</div>
) : (
  <div className={`grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${cols}`} aria-hidden="true">
    {Array.from({ length: n }).map((_, i) => <ProductSkeleton key={i} />)}
  </div>
)
export const EmptyState = ({ title = 'Nothing found', text, action, as: Heading = 'h3' }) => (
  <div className="flex flex-col items-center rounded-xl bg-white px-6 py-14 text-center shadow-card">
    <PackageSearch size={44} className="text-slate-500" />
    <Heading className="mt-3 text-lg font-semibold text-navy">{title}</Heading>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)
