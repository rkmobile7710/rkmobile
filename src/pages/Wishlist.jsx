import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import ProductGrid from '../components/ProductGrid.jsx'
import { EmptyState } from '../components/States.jsx'
import { useProductsByIds } from '../hooks/useCatalog.js'
import { useShop } from '../context/ShopContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { useSeo } from '../hooks/useSeo.js'

export default function Wishlist() {
  const { wishlist, addToCart } = useShop()
  const { products, loading, error } = useProductsByIds(wishlist)
  const { user } = useAuth()
  const { settings } = useSettings()
  useSeo({ title: 'My Wishlist', noindex: true })
  // products that were unpublished/removed simply do not appear (they cannot be bought anyway)
  const saved = products.filter((p) => wishlist.includes(p.id))
  const buyable = saved.filter((p) => p.stock > 0)
  return (
    <div className="container-x py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="flex items-center gap-2 text-2xl font-bold text-navy"><Heart className="fill-red-500 text-red-500" size={24} /> My Wishlist</h1>
          {!loading && <p className="text-sm text-slate-500">{saved.length} saved item{saved.length === 1 ? '' : 's'}</p>}</div>
        {buyable.length > 1 && <button className="btn btn-primary" onClick={() => buyable.forEach((p) => addToCart(p))}>Add all in-stock items to cart</button>}
      </div>
      {!user && (
        <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          Your wishlist is saved on this device only. <Link to="/login?next=/wishlist" className="font-semibold text-brand underline">Log in</Link> to keep it on your account.
        </p>
      )}
      {error ? <EmptyState title="Could not load your wishlist" text="Please refresh and try again." /> : (
        <ProductGrid products={saved} loading={loading} empty={
          <EmptyState title="Your wishlist is empty" text="Tap the heart on any product to save it here." action={<Link to="/products" className="btn btn-primary">Browse products</Link>} />} />
      )}
    </div>
  )
}
