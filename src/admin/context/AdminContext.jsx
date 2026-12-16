// Admin state = real database data. Each action talks to Supabase, then reloads what it changed.
import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as api from '../../services/admin.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { readActivity, addActivity } from '../lib/activity.js'
import { BOOKING_STATUS_LABEL } from '../../lib/constants.js'
import { friendlyError } from '../../lib/errors.js'
import { DEFAULT_SETTINGS } from '../../lib/utils.js'

const Ctx = createContext(null)
export const useAdmin = () => useContext(Ctx)

export function AdminProvider({ children }) {
  const qc = useQueryClient()
  const userId = useAuth().user?.id
  const [activity, setActivity] = useState(() => readActivity(userId))
  const [data, setData] = useState({ products: [], categories: [], orders: [], reviews: [], banners: [], bookings: [], settings: DEFAULT_SETTINGS, customers: 0 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.type === 'err' ? 6000 : 3500); return () => clearTimeout(t) }, [toast])   // errors stay longer so they can be read
  const dismissToast = useCallback(() => setToast(null), [])
  const notify = useCallback((msg, type = 'ok') => setToast({ msg, type, k: Date.now() }), [])

  const loaders = useMemo(() => ({
    products: api.loadProducts, categories: api.loadCategories, orders: api.loadOrders,
    reviews: api.loadReviews, banners: api.loadBanners, bookings: api.loadBookings, settings: api.loadSettings, customers: api.loadCustomerCount,
  }), [])

  const reload = useCallback(async (...keys) => {
    const list = keys.length ? keys : Object.keys(loaders)
    const results = await Promise.all(list.map((k) => loaders[k]().then((v) => [k, v])))
    setData((d) => ({ ...d, ...Object.fromEntries(results) }))
    if (!keys.length) setLoadError('')
    qc.invalidateQueries()                    // storefront caches pick up admin changes immediately
  }, [loaders, qc])

  useEffect(() => {
    let live = true
    reload().catch((e) => live && setLoadError(friendlyError(e))).finally(() => live && setLoading(false))
    return () => { live = false }
  }, [reload])

  // Runs an admin action; returns true on success, false (with an error toast) on failure.
  // `done` describes the action for the dashboard's activity list; it is recorded only if the action itself succeeded.
  const run = useCallback(async (fn, refresh, done) => {
    try {
      await fn()
      if (done) setActivity((list) => addActivity(userId, list, done))
      await reload(...refresh); return true
    }
    catch (e) { notify(friendlyError(e), 'err'); return false }
  }, [reload, notify, userId])

  const find = (key, id) => data[key].find((x) => x.id === id)
  const productName = (id) => find('products', id)?.name || 'a product'
  const describeProduct = (p) => {
    if (!p.id) return `Added product "${p.name}"`
    const name = p.name || productName(p.id), fields = Object.keys(p).filter((k) => k !== 'id').join()
    if (fields === 'stock') return `Set stock of "${name}" to ${p.stock}`
    return `Updated product "${name}"`
  }

  const value = {
    ...data, loading, loadError, toast, notify, dismissToast, reload, activity,
    saveProduct: (p) => run(() => api.saveProduct(p, find('products', p.id)), ['products'], describeProduct(p)),
    deleteProduct: (p) => run(() => api.deleteProduct(p), ['products'], `Deleted product "${p.name}"`),
    saveCategory: (c) => run(() => api.saveCategory(c, find('categories', c.id)), ['categories'], `${c.id ? 'Updated' : 'Added'} category "${c.name}"`),
    setCategoryVisible: (id, v) => run(() => api.setCategoryVisible(id, v), ['categories'], `${v ? 'Showed' : 'Hid'} category "${find('categories', id)?.name || ''}"`),
    deleteCategory: async (c) => {
      if (data.products.some((p) => p.category === c.id)) { notify('Cannot delete: products still use this category', 'err'); return false }
      return run(() => api.deleteCategory(c), ['categories'], `Deleted category "${c.name}"`)
    },
    setOrderStatus: (id, label) => run(() => api.setOrderStatus(id, label), ['orders', 'products'], `Order ${find('orders', id)?.number || ''} marked ${label}`),   // stock may change
    setOrderPaymentStatus: (id, s) => run(() => api.setOrderPaymentStatus(id, s), ['orders'], `Order ${find('orders', id)?.number || ''} payment marked ${s}`),
    adjustStock: (id, delta) => run(() => api.adjustStock(id, delta), ['products'], `${delta > 0 ? 'Added' : 'Removed'} ${Math.abs(delta)} stock ${delta > 0 ? 'to' : 'from'} "${productName(id)}"`),
    setBookingStatus: (id, s) => run(() => api.setBookingStatus(id, s), ['bookings'], `Booking ${find('bookings', id)?.ref || ''} marked ${BOOKING_STATUS_LABEL[s] || s}`),
    deleteBooking: (id) => run(() => api.deleteBooking(id), ['bookings'], `Deleted booking ${find('bookings', id)?.ref || ''}`),
    setReviewStatus: (id, s) => run(() => api.setReviewStatus(id, s), ['reviews', 'products'], `${s === 'hidden' ? 'Hid' : 'Approved'} a review of "${find('reviews', id)?.productName || 'a product'}"`),
    deleteReview: (r) => run(() => api.deleteReview(r), ['reviews', 'products'], `Deleted a review of "${r.productName}"`),
    saveBanner: (b) => run(() => api.saveBanner(b, find('banners', b.id)), ['banners'], `${b.id ? 'Updated' : 'Added'} banner "${b.title}"`),
    setBannerVisible: (id, v) => run(() => api.setBannerVisible(id, v), ['banners'], `${v ? 'Showed' : 'Hid'} banner "${find('banners', id)?.title || ''}"`),
    deleteBanner: (b) => run(() => api.deleteBanner(b), ['banners'], `Deleted banner "${b.title}"`),
    saveSettings: (s) => run(() => api.saveSettings(s), ['settings'], 'Updated shop settings'),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
