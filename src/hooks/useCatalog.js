import { useQuery, keepPreviousData } from '@tanstack/react-query'
import * as api from '../services/catalog.js'
import { fetchReviewSummary } from '../services/reviews.js'

// Caching: the catalogue changes only when the shop edits it, so short stale times are enough and
// the admin panel invalidates every query after each change (see AdminContext.reload).
const SHORT = { staleTime: 30_000 }
const LONG = { staleTime: 5 * 60_000 }

export const useProductsPage = (params) => {
  const q = useQuery({ queryKey: ['products-page', params], queryFn: () => api.fetchProductsPage(params), placeholderData: keepPreviousData, ...SHORT })
  return { items: q.data?.items || [], total: q.data?.total || 0, loading: q.isLoading, fetching: q.isFetching, error: q.error, refetch: q.refetch }
}
// Whole catalogue for the listing / search (see fetchCatalogue). `enabled` lets the search box wait until it is used.
export const useCatalogue = ({ enabled = true } = {}) => {
  const q = useQuery({ queryKey: ['catalogue'], queryFn: api.fetchCatalogue, enabled, ...SHORT })
  return { products: q.data || EMPTY, loading: enabled && q.isLoading, error: q.error, refetch: q.refetch, ready: !!q.data }
}
const EMPTY = []
export const useProductsByIds = (ids) => {
  const key = [...new Set(ids)].sort()
  const q = useQuery({ queryKey: ['products-by-ids', key], queryFn: () => api.fetchProductsByIds(key), enabled: key.length > 0, ...SHORT })
  return { products: q.data || [], loading: key.length > 0 && q.isLoading, error: q.error }
}
export const useHomeProducts = () => {
  const q = useQuery({ queryKey: ['home-products'], queryFn: api.fetchHomeProducts, ...SHORT })
  return { sections: q.data, loading: q.isLoading, error: q.error }
}
export const useRelated = (p) => useQuery({ queryKey: ['related', p?.id], queryFn: () => api.fetchRelated(p.category, p.id), enabled: !!p, ...SHORT })
export const useProduct = (id) => useQuery({ queryKey: ['product', id], queryFn: () => api.fetchProduct(id), ...SHORT })
export const useCategoryCounts = () => useQuery({ queryKey: ['category-counts'], queryFn: api.fetchCategoryCounts, ...SHORT })
export const useCategories = () => {
  const q = useQuery({ queryKey: ['categories'], queryFn: api.fetchCategories, ...LONG })
  return { categories: q.data || [], loading: q.isLoading, error: q.error }
}
export const useBanners = () => {
  const q = useQuery({ queryKey: ['banners'], queryFn: api.fetchBanners, ...LONG })
  return { banners: q.data || [], loading: q.isLoading }
}
export const useProductReviews = (id) => useQuery({ queryKey: ['reviews', id], queryFn: () => api.fetchProductReviews(id), ...SHORT })
export const useReviewSummary = (id) => useQuery({ queryKey: ['review-summary', id], queryFn: () => fetchReviewSummary(id), ...SHORT })
export const useTestimonials = () => {
  const q = useQuery({ queryKey: ['testimonials'], queryFn: api.fetchTestimonials, ...LONG })
  return { testimonials: q.data || [], loading: q.isLoading }
}
