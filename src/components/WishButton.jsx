import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Heart } from 'lucide-react'
import { useShop } from '../context/ShopContext.jsx'

// Heart toggle that uses the existing wishlist logic (toggleWish: local for guests, synced when signed in).
// variant "icon" = round button for image corners; "button" = full labelled button for product pages.
export default function WishButton({ id, name = '', variant = 'icon', size = 18, className = '' }) {
  const { wishlist, toggleWish } = useShop()
  const reduce = useReducedMotion()
  const liked = wishlist.includes(id)
  const label = liked ? `Remove ${name || 'item'} from wishlist` : `Add ${name || 'item'} to wishlist`
  const heart = (
    <span className="relative inline-flex">
      <m.span initial={false} animate={liked && !reduce ? { scale: [1, 1.45, 0.92, 1] } : { scale: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="inline-flex">
        <Heart size={size} className={`transition-colors duration-200 ${liked ? 'fill-red-500 text-red-500' : variant === 'icon' ? 'text-slate-500' : ''}`} />
      </m.span>
      <AnimatePresence>
        {liked && !reduce && (
          <m.span key="ring" initial={{ scale: 0.5, opacity: 0.55 }} animate={{ scale: 2.4, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-full bg-red-400/50" aria-hidden="true" />
        )}
      </AnimatePresence>
    </span>
  )
  if (variant === 'button') {
    return (
      <button type="button" onClick={() => toggleWish(id)} aria-pressed={liked} aria-label={label} data-testid="wish-btn"
        className={`btn btn-outline ${liked ? '!border-red-200 !bg-red-50 !text-red-600' : ''} ${className}`}>
        {heart} {liked ? 'Saved to Wishlist' : 'Add to Wishlist'}
      </button>
    )
  }
  return (
    <button type="button" onClick={() => toggleWish(id)} aria-pressed={liked} aria-label={label} title={liked ? 'Remove from wishlist' : 'Add to wishlist'} data-testid="wish-btn"
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-md ring-1 ring-black/5 transition duration-200 hover:scale-110 hover:shadow-lg active:scale-90 ${className}`}>
      {heart}
    </button>
  )
}
