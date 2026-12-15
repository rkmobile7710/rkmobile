// Admin state = real database data. Each action talks to Supabase, then reloads what it changed.
import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as api from '../../services/admin.js'
import { friendlyError } from '../../lib/errors.js'
import { DEFAULT_SETTINGS } from '../../lib/utils.js'

const Ctx = createContext(null)
export const useAdmin = () => useContext(Ctx)

export function AdminProvider({ children }) {
  const qc = useQueryClient()
  const [data, setData] = useState({ products: [], categories: [], orders: [], reviews: [], banners: [], bookings: [], settings: DEFAULT_SETTINGS, customers: 0 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3000); return () => clearTimeout(t) }, [toast])
  const notify = useCallback((msg, type = 'ok') => setToast({ msg, type, k: Date.now() }), [])

  const loaders = useMemo(() => ({
    products: api.loadProducts, categories: api.loadCategories, orders: api.loadOrders,
    reviews: api.loadReviews, banners: api.loadBanners, bookings: api.loadBookings, settings: api.loadSettings, customers: api.loadCustomerCount,
  }), [])

  const reload = useCallback(async (...keys) => {
    const list = keys.length ? keys : Object.keys(loaders)
    const results = await Promise.all(list.map((k) => loaders[k]().then((v) => [k, v])))
    setData((d) => ({ ...d, ...Object.fromEntries(results) }))
    qc.invalidateQueries()                    // storefront caches pick up admin changes immediately
  }, [loaders, qc])

  useEffect(() => {
    let live = true
    reload().catch((e) => live && setLoadError(friendlyError(e))).finally(() => live && setLoading(false))
    return () => { live = false }
  }, [reload])

  // Runs an admin action; returns true on success, false (with an error toast) on failure.
  const run = useCallback(async (fn, refresh) => {
    try { await fn(); await reload(...refresh); return true }
    catch (e) { notify(friendlyError(e), 'err'); return false }
  }, [reload, notify])

  const value = {
    ...data, loading, loadError, toast, notify, reload,
    saveProduct: (p) => run(() => api.saveProduct(p, data.products.find((x) => x.id === p.id)), ['products']),
    deleteProduct: (p) => run(() => api.deleteProduct(p), ['products']),
    saveCategory: (c) => run(() => api.saveCategory(c, data.categories.find((x) => x.id === c.id)), ['categories']),
    setCategoryVisible: (id, v) => run(() => api.setCategoryVisible(id, v), ['categories']),
    deleteCategory: async (c) => {
      if (data.products.some((p) => p.category === c.id)) { notify('Cannot delete: products still use this category', 'err'); return false }
      return run(() => api.deleteCategory(c), ['categories'])
    },
    setOrderStatus: (id, label) => run(() => api.setOrderStatus(id, label), ['orders', 'products']),   // stock may change
    setOrderPaymentStatus: (id, s) => run(() => api.setOrderPaymentStatus(id, s), ['orders']),
    adjustStock: (id, delta) => run(() => api.adjustStock(id, delta), ['products']),
    setBookingStatus: (id, s) => run(() => api.setBookingStatus(id, s), ['bookings']),
    deleteBooking: (id) => run(() => api.deleteBooking(id), ['bookings']),
    setReviewStatus: (id, s) => run(() => api.setReviewStatus(id, s), ['reviews', 'products']),
    deleteReview: (r) => run(() => api.deleteReview(r), ['reviews', 'products']),
    saveBanner: (b) => run(() => api.saveBanner(b, data.banners.find((x) => x.id === b.id)), ['banners']),
    setBannerVisible: (id, v) => run(() => api.setBannerVisible(id, v), ['banners']),
    deleteBanner: (b) => run(() => api.deleteBanner(b), ['banners']),
    saveSettings: (s) => run(() => api.saveSettings(s), ['settings']),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
