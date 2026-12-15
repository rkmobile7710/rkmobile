import { LOW_STOCK } from './constants.js'

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

// Joins the saved cart ([{id, qty}]) with the live catalogue.
// - a product that no longer exists is dropped
// - quantity is limited to the stock that is available right now
// - out-of-stock lines are KEPT (flagged) so the customer sees why checkout is blocked
export function resolveCart(cart, products) {
  const byId = new Map(products.map((p) => [p.id, p]))
  return cart.map((c) => {
    const p = byId.get(c.id)
    if (!p) return null
    const inStock = p.stock > 0
    const qty = inStock ? Math.max(1, Math.min(c.qty, p.stock)) : c.qty
    return { id: p.id, p, qty, inStock, clamped: inStock && c.qty > p.stock, lowStock: inStock && p.stock <= LOW_STOCK }
  }).filter(Boolean)
}

// Same maths the database uses in place_order(): subtotal = MRP x qty, total = selling price x qty.
export function cartTotals(lines) {
  const ok = lines.filter((l) => l.inStock)
  const subtotal = round2(ok.reduce((s, l) => s + l.p.mrp * l.qty, 0))
  const total = round2(ok.reduce((s, l) => s + l.p.price * l.qty, 0))
  return {
    subtotal, total, discount: round2(subtotal - total),
    count: ok.reduce((s, l) => s + l.qty, 0),
    hasProblems: lines.some((l) => !l.inStock),
    problemCount: lines.filter((l) => !l.inStock).length,
  }
}

// What we send to place_order(): ids and quantities only. Prices always come from the database.
export const toOrderItems = (lines) => lines.filter((l) => l.inStock).map((l) => ({ product_id: l.id, quantity: l.qty }))
