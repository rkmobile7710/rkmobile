import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, m } from 'framer-motion'
import { Heart, ShoppingCart, ArrowRight, LayoutGrid } from 'lucide-react'
import WishlistCard from '../components/WishlistCard.jsx'
import { SkeletonGrid, EmptyState } from '../components/States.jsx'
import { useProductsByIds } from '../hooks/useCatalog.js'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { useSeo } from '../hooks/useSeo.js'
import { productEnquiryMessage } from '../lib/whatsapp.js'

function WishlistEmpty() {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-16 text-center shadow-card ring-1 ring-slate-100" data-testid="wish-empty">
      <div className="relative">
        <span className="float-y flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-red-50 to-rose-100 text-red-400"><Heart size={52} strokeWidth={1.5} /></span>
        <Heart size={16} className="absolute -right-2 top-2 fill-red-300 text-red-300" aria-hidden="true" />
        <Heart size={12} className="absolute -left-3 bottom-4 fill-rose-200 text-rose-200" aria-hidden="true" />
      </div>
      <h2 className="mt-6 text-xl font-bold text-navy">Your wishlist is empty</h2>
      <p className="mt-1 max-w-sm text-sm text-slate-500">Tap the heart on any product to save it here.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/products" className="btn btn-primary">Browse products <ArrowRight size={16} /></Link>
        <Link to="/categories" className="btn btn-outline"><LayoutGrid size={16} /> Shop by category</Link>
      </div>
    </div>
  )
}

export default function Wishlist() {
  const { wishlist, cart, addToCart, toggleWish, notify, setCartOpen } = useShop()
  const { products, loading, error } = useProductsByIds(wishlist)
  const { user } = useAuth()
  const { settings, waLink } = useSettings()
  useSeo({ title: 'My Wishlist', noindex: true })
  // products that were unpublished/removed simply do not appear (they cannot be bought anyway)
  const saved = products.filter((p) => wishlist.includes(p.id))
  const buyable = saved.filter((p) => p.stock > 0)
  const soldOut = saved.length - buyable.length
  const inCart = (id) => cart.find((i) => i.id === id)?.qty || 0
  // toggleWish decides add/remove from the wishlist it saw when it was created, so Undo must call the LATEST one
  const toggleRef = useRef(toggleWish)
  toggleRef.current = toggleWish

  // Remove: the heart is switched off through the existing toggleWish, and the toast offers Undo (toggles it back on).
  const remove = (p) => {
    toggleWish(p.id)
    notify('Removed from wishlist', { type: 'info', action: { label: 'Undo', onClick: () => toggleRef.current(p.id) } })
  }
  // Move to cart: add through the normal cart rules; only leave the wishlist if something was really added.
  const move = (p) => {
    const have = inCart(p.id)
    if (p.stock <= 0) return
    addToCart(p, 1)
    if (have >= p.stock) return                       // cart already holds every unit: addToCart explains it, the product stays saved
    toggleWish(p.id)
    queueMicrotask(() => notify('Moved to cart', { type: 'success', action: { label: 'View cart', onClick: () => setCartOpen(true) } }))
  }

  return (
    <div className="container-x py-6">
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-slate-900 to-blue-900 px-5 py-6 text-white sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rounded-full bg-red-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-2xl font-bold sm:text-3xl"><Heart className="fill-red-500 text-red-500" size={28} /> My Wishlist</h1>
            {!loading && !error && (
              <p className="mt-1.5 text-sm text-white/70" aria-live="polite">
                <m.span key={saved.length} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="inline-block">{saved.length} saved item{saved.length === 1 ? '' : 's'}</m.span>
                {saved.length > 0 && soldOut > 0 && <> · {soldOut} out of stock</>}
              </p>
            )}
          </div>
          {buyable.length > 1 && <button className="btn btn-accent" onClick={() => buyable.forEach((p) => addToCart(p))}><ShoppingCart size={16} /> Add all in-stock items to cart</button>}
        </div>
      </div>

      {!user && (
        <p className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-3.5 text-sm text-blue-900">
          Your wishlist is saved on this device only. <Link to="/login?next=/wishlist" className="font-semibold text-brand underline">Log in</Link> to keep it on your account.
        </p>
      )}

      {error ? <EmptyState title="Could not load your wishlist" text="Please refresh and try again." />
        : loading ? <SkeletonGrid n={Math.min(Math.max(wishlist.length, 4), 8)} />
        : !saved.length ? <WishlistEmpty />
        : (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" data-testid="wish-grid">
            <AnimatePresence initial={false}>
              {saved.map((p) => (
                <WishlistCard key={p.id} product={p} inCart={inCart(p.id)} onRemove={remove} onMove={move}
                  waHref={p.stock <= 0 ? waLink(productEnquiryMessage(settings.shopName, p)) : null} />
              ))}
            </AnimatePresence>
          </ul>
        )}
    </div>
  )
}
