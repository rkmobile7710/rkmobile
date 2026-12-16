import { useCallback, useEffect, useRef, useState } from 'react'
import { useShop } from '../context/ShopContext.jsx'

// Wraps the existing addToCart() (cart rules and toasts stay exactly as they were) and adds a short-lived
// "Added" state for buttons. `done` is only set when something was really added: if the cart already holds
// every unit in stock, addToCart() refuses with its own toast and `done` stays false.
export function useAddToCart(product) {
  const { addToCart, cart } = useShop()
  const [done, setDone] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { setDone(false) }, [product?.id])
  const inCart = product ? cart.find((i) => i.id === product.id)?.qty || 0 : 0
  const add = useCallback((qty = 1) => {
    if (!product) return
    const have = cart.find((i) => i.id === product.id)?.qty || 0
    addToCart(product, qty)
    if (product.stock > 0 && have < product.stock) {
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), 2200)
    }
  }, [product, cart, addToCart])
  return { add, done, inCart }
}
