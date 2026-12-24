// Oldest stock is treated as sold first, so what is in stock now belongs to the newest lots.
export function summarise(products, batches) {
  const byProduct = new Map()
  for (const b of [...batches].sort((a, z) => z.created_at.localeCompare(a.created_at))) {
    if (!byProduct.has(b.product_id)) byProduct.set(b.product_id, [])
    byProduct.get(b.product_id).push(b)
  }
  return products.map((p) => {
    let left = p.stock, cost = 0, profit = 0
    const lots = (byProduct.get(p.id) || []).map((b) => {
      const remaining = Math.min(b.qty, left); left -= remaining
      cost += remaining * b.cost_price; profit += remaining * (b.sell_price - b.cost_price)
      return { ...b, remaining }
    })
    return { product: p, lots, cost, profit, unpriced: left, bought: lots.reduce((s, b) => s + b.qty, 0) }
  })
}
