import { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from './AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import { UUID_RE } from '../lib/constants.js'
import { friendlyError } from '../lib/errors.js'
import { resolveCart, cartTotals } from '../lib/cart.js'
import { fetchProductsByIds } from '../services/catalog.js'

// Two contexts on purpose: the toast changes on every notification, and components that only need the cart
// (cards, navbar, pages) must not re-render each time a message appears.
const Ctx = createContext(null)
const ToastCtx = createContext(null)
export const useShop = () => useContext(Ctx)
export const useToast = () => useContext(ToastCtx)

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const onlyIds = (list) => (Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && UUID_RE.test(x))
const cleanCart = (list) => (Array.isArray(list) ? list : []).filter((i) => i && UUID_RE.test(i.id) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 100)

export function ShopProvider({ children }) {
  const { user } = useAuth()
  const [cart, setCart] = useState(() => cleanCart(load('rk_cart', [])))
  const [wishlist, setWishlist] = useState(() => onlyIds(load('rk_wish', [])))
  const [toast, setToast] = useState(null)
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => { try { localStorage.setItem('rk_cart', JSON.stringify(cart)) } catch {} }, [cart])
  useEffect(() => { try { localStorage.setItem('rk_wish', JSON.stringify(wishlist)) } catch {} }, [wishlist])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.dur); return () => clearTimeout(t) }, [toast])
  // the same cart in another tab stays in sync
  useEffect(() => {
    const h = (e) => { if (e.key === 'rk_cart') setCart(cleanCart(load('rk_cart', []))); if (e.key === 'rk_wish') setWishlist(onlyIds(load('rk_wish', []))) }
    window.addEventListener('storage', h); return () => window.removeEventListener('storage', h)
  }, [])

  // notify(msg) works exactly as before. Optional 2nd argument: a type string ('success' | 'info' | 'warning' | 'error') or
  // { type, action: { label, onClick } } for a button inside the toast (e.g. "View cart", "Undo"). Toasts with a button stay a little longer.
  const notify = useCallback((msg, opts) => {
    const o = typeof opts === 'string' ? { type: opts } : opts || {}
    setToast({ msg, k: Date.now(), type: o.type || 'info', action: o.action || null, dur: o.action ? 4800 : 2600 })
  }, [])
  const dismissToast = useCallback(() => setToast(null), [])

  // The cart needs live data (price, stock) for the products IN the cart only, not the whole catalogue.
  const cartKey = useMemo(() => cart.map((i) => i.id).sort(), [cart.map((i) => i.id).sort().join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  const cartQuery = useQuery({ queryKey: ['cart-products', cartKey], queryFn: () => fetchProductsByIds(cartKey), enabled: cartKey.length > 0, staleTime: 20_000 })
  const cartProducts = cartQuery.data
  const productsLoading = cartKey.length > 0 && cartQuery.isLoading

  // Once the live data is known: drop lines whose product no longer exists / is unpublished and clamp quantities to stock.
  // Out-of-stock lines are kept (flagged in the cart) so the customer is told, not silently surprised.
  useEffect(() => {
    if (!cartProducts || cartQuery.isError) return    // never wipe the cart because of a failed request
    setCart((c) => {
      const next = c.filter((i) => cartProducts.some((p) => p.id === i.id))
        .map((i) => { const p = cartProducts.find((x) => x.id === i.id); return p.stock > 0 ? { ...i, qty: Math.max(1, Math.min(i.qty, p.stock)) } : i })
      return next.length === c.length && next.every((n, k) => n.qty === c[k].qty) ? c : next
    })
  }, [cartProducts, cartQuery.isError])

  // Wishlist: local for guests; synced with the wishlists table (RLS: own rows only) when signed in.
  const prevUser = useRef(null)
  useEffect(() => {
    if (!user) {
      if (prevUser.current) setWishlist([])              // signed out: the wishlist is private, clear it from this device
      prevUser.current = null
      return
    }
    prevUser.current = user.id
    let live = true
    ;(async () => {
      const { data, error } = await supabase.from('wishlists').select('product_id')
      if (error || !live) return
      const remote = data.map((r) => r.product_id)
      const local = onlyIds(load('rk_wish', [])).filter((id) => !remote.includes(id))
      let toAdd = []
      if (local.length) {
        try { toAdd = (await fetchProductsByIds(local)).map((p) => p.id) } catch { toAdd = [] }     // only products that still exist
        if (toAdd.length) await supabase.from('wishlists').upsert(toAdd.map((product_id) => ({ user_id: user.id, product_id })), { onConflict: 'user_id,product_id', ignoreDuplicates: true })
      }
      if (live) setWishlist([...new Set([...remote, ...toAdd])])
    })()
    return () => { live = false }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // `product` = a product object (from a card, the product page or the wishlist); its stock decides the limit.
  const addToCart = useCallback((product, qty = 1) => {
    if (!product || product.stock <= 0) return notify('This item is out of stock', 'warning')
    let result = 'added'
    setCart((c) => {
      const ex = c.find((i) => i.id === product.id)
      const have = ex?.qty || 0
      if (have >= product.stock) { result = 'full'; return c }
      const want = have + qty
      const next = Math.max(1, Math.min(want, product.stock))
      result = want > product.stock ? 'capped' : 'added'
      return ex ? c.map((i) => (i.id === product.id ? { ...i, qty: next } : i)) : [...c, { id: product.id, qty: next }]
    })
    // setState updaters run during the next render, so the toast is queued after it
    queueMicrotask(() => result === 'added'
      ? notify('Added to cart', { type: 'success', action: { label: 'View cart', onClick: () => setCartOpen(true) } })
      : notify(result === 'full' ? `You already have all ${product.stock} available in your cart` : `Only ${product.stock} available: cart quantity limited to stock`, 'warning'))
  }, [notify])

  const setQty = useCallback((id, qty) => {
    const prod = cartProducts?.find((x) => x.id === id)
    const max = prod ? Math.max(prod.stock, 1) : 100
    setCart((c) => (qty <= 0 ? c.filter((i) => i.id !== id) : c.map((i) => (i.id === id ? { ...i, qty: Math.min(qty, max) } : i))))
  }, [cartProducts])
  const removeFromCart = useCallback((id) => setCart((c) => c.filter((i) => i.id !== id)), [])
  const clearCart = useCallback(() => setCart([]), [])
  const refetchCart = useCallback(() => (cartKey.length ? cartQuery.refetch() : Promise.resolve()), [cartKey.length, cartQuery.refetch]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleWish = useCallback(async (id) => {
    const has = wishlist.includes(id)
    setWishlist((w) => (has ? w.filter((x) => x !== id) : [...w, id]))
    notify(has ? 'Removed from wishlist' : 'Saved to wishlist', has ? 'info' : 'success')
    if (!user) return
    const { error } = has
      ? await supabase.from('wishlists').delete().eq('product_id', id).eq('user_id', user.id)
      : await supabase.from('wishlists').insert({ user_id: user.id, product_id: id })
    if (error && error.code !== '23505') {
      setWishlist((w) => (has ? [...w, id] : w.filter((x) => x !== id)))   // roll back
      notify(friendlyError(error), 'error')
    }
  }, [wishlist, user, notify])

  // cart lines joined with live product data, plus subtotal / discount / total (same maths as the database)
  const lines = useMemo(() => resolveCart(cart, cartProducts || []), [cart, cartProducts])
  const totals = useMemo(() => cartTotals(lines), [lines])
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart])
  const value = useMemo(() => ({
    cart, lines, totals, wishlist, cartCount, addToCart, setQty, removeFromCart, clearCart, toggleWish, notify, cartOpen, setCartOpen,
    cartReady: !productsLoading, cartError: cartQuery.isError, refetchCart,
  }), [cart, lines, totals, wishlist, cartCount, addToCart, setQty, removeFromCart, clearCart, toggleWish, notify, cartOpen, productsLoading, cartQuery.isError, refetchCart])
  const toastValue = useMemo(() => ({ toast, dismiss: dismissToast }), [toast, dismissToast])
  return <Ctx.Provider value={value}><ToastCtx.Provider value={toastValue}>{children}</ToastCtx.Provider></Ctx.Provider>
}
