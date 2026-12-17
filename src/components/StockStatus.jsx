import { stockInfo } from '../lib/utils.js'
const DOT = { 'text-red-700': 'bg-red-500', 'text-orange-700': 'bg-orange-500', 'text-green-700': 'bg-green-500' }
// Coloured dot + the existing stock wording (In stock / Only N left / Out of stock).
export default function StockStatus({ stock, className = '' }) {
  const s = stockInfo(stock)
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${s.cls} ${className}`} data-testid="stock-status">
      <span className={`h-2 w-2 rounded-full ${DOT[s.cls]} ${stock > 0 && stock <= 5 ? 'animate-pulse' : ''}`} aria-hidden="true" />
      {s.label}
    </span>
  )
}
