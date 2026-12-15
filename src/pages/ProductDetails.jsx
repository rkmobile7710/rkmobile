import { useMemo, useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Heart, Minus, Plus, ShoppingCart, Zap, MessageCircle, BadgeCheck } from 'lucide-react'
import ImageBox from '../components/ImageBox.jsx'
import Stars from '../components/Stars.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import SectionHeader from '../components/SectionHeader.jsx'
import { EmptyState } from '../components/States.jsx'
import { useProduct, useRelated, useProductReviews, useReviewSummary } from '../hooks/useCatalog.js'
import ReviewForm from '../components/ReviewForm.jsx'
import { productEnquiryMessage } from '../lib/whatsapp.js'
import { useShop } from '../context/ShopContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { formatPrice, discountPct, stockInfo, fmtDate } from '../lib/utils.js'
import { publicUrl } from '../services/mappers.js'
import { BUCKETS } from '../lib/constants.js'

function Gallery({ p }) {
  const [view, setView] = useState(0)
  const [zoom, setZoom] = useState(null)       // {x, y} in % while hovering
  useEffect(() => { setView(0) }, [p.id])
  const imgs = p.images
  const cur = imgs[view]
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }
  return (
    <div>
      <div className="overflow-hidden rounded-xl bg-white shadow-card">
        {cur ? (
          <div className="aspect-square cursor-zoom-in overflow-hidden" onMouseMove={move} onMouseLeave={() => setZoom(null)}>
            <img src={cur.url} alt={p.name} className="h-full w-full object-cover transition-transform duration-200"
              style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
          </div>
        ) : <ImageBox icon={p.icon} tone={p.tone} size={96} className="aspect-square" />}
      </div>
      {imgs.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {imgs.map((im, i) => (
            <button key={im.id} onClick={() => setView(i)} aria-label={`Show image ${i + 1}`} className={`overflow-hidden rounded-lg border-2 ${view === i ? 'border-brand' : 'border-transparent'}`}>
              <img src={im.url} alt="" loading="lazy" className="aspect-square h-full w-full object-cover" />
            </button>))}
        </div>
      )}
    </div>
  )
}

function Reviews({ p }) {
  const { data: reviews = [], isLoading } = useProductReviews(p.id)
  const { data: sum } = useReviewSummary(p.id)
  const total = sum?.total ?? reviews.length
  const avg = sum?.average ?? (reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0)
  const count = (s) => sum?.distribution?.[s] ?? reviews.filter((r) => r.rating === s).length
  return (
    <div id="reviews" className="scroll-mt-24 rounded-xl bg-white p-5 shadow-card">
      <h2 className="mb-3 text-lg font-bold text-navy">Ratings & Reviews</h2>
      {isLoading ? <div className="h-24 animate-pulse rounded bg-slate-100" /> : !total ? (
        <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">No reviews yet. Be the first to review this product.</p>
      ) : (
        <>
          <div className="flex items-center gap-5">
            <div className="text-center"><p className="text-4xl font-extrabold text-navy" data-testid="avg-rating">{avg.toFixed(1)}</p><Stars rating={avg} /><p className="text-xs text-slate-500">{total} review{total === 1 ? '' : 's'}</p></div>
            <div className="flex-1 space-y-1.5">
              {[5, 4, 3, 2, 1].map((s) => (
                <div key={s} className="flex items-center gap-2 text-xs"><span className="w-3">{s}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded bg-slate-100"><div className="h-full bg-accent" style={{ width: `${(count(s) / total) * 100}%` }} /></div>
                  <span className="w-5 text-right text-slate-500">{count(s)}</span></div>))}
            </div>
          </div>
          <ul className="mt-5 divide-y">
            {reviews.map((r) => (
              <li key={r.id} className="py-3" data-testid="review-item">
                <div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} size={14} /><span className="text-sm font-semibold text-navy">{r.name}</span>
                  {r.verified && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><BadgeCheck size={14} />Verified purchase</span>}
                  <span className="ml-auto text-xs text-slate-400">{fmtDate(r.date)}</span></div>
                {r.text && <p className="mt-1 text-sm text-slate-600">{r.text}</p>}
                {r.imagePaths.length > 0 && <div className="mt-2 flex gap-2">{r.imagePaths.map((path) => <a key={path} href={publicUrl(BUCKETS.review, path)} target="_blank" rel="noopener noreferrer"><img src={publicUrl(BUCKETS.review, path)} alt="Customer photo" loading="lazy" className="h-16 w-16 rounded-md object-cover" /></a>)}</div>}
              </li>))}
          </ul>
        </>
      )}
      <ReviewForm product={p} />
    </div>
  )
}
import { useSeo } from '../hooks/useSeo.js'
import { productLd, clip } from '../lib/seo.js'

export default function ProductDetails() {
  const { id } = useParams()
  const { data: p, isLoading, error } = useProduct(id)
  const { data: related = [] } = useRelated(p)
  const { addToCart, toggleWish, wishlist } = useShop()
  const nav = useNavigate()
  const { settings, waLink } = useSettings()
  const [qty, setQty] = useState(1)

  useEffect(() => { setQty(1) }, [id])
  const ld = useMemo(() => (p ? productLd(p, window.location.origin, settings.shopName) : null), [p, settings.shopName])
  useSeo(p ? { title: p.name, description: clip(p.description || `${p.name} available at ${settings.shopName}. ${p.categoryName}.`), image: p.images[0]?.url, type: 'product', jsonLd: ld, path: `/products/${p.id}` } : { title: 'Product', noindex: true })

  if (isLoading) return <div className="container-x animate-pulse py-8"><div className="grid gap-8 md:grid-cols-2"><div className="aspect-square rounded-xl bg-slate-200" /><div className="space-y-3"><div className="h-6 w-2/3 rounded bg-slate-200" /><div className="h-4 w-1/3 rounded bg-slate-200" /><div className="h-10 w-1/2 rounded bg-slate-200" /></div></div></div>
  if (error) return <div className="container-x py-12"><EmptyState title="Could not load this product" text="Please check your connection and try again." action={<Link to="/products" className="btn btn-primary">Browse products</Link>} /></div>
  if (!p) return <div className="container-x py-12"><EmptyState title="Product not found" text="It may have been removed or is no longer available." action={<Link to="/products" className="btn btn-primary">Browse products</Link>} /></div>

  const off = discountPct(p.price, p.mrp), stock = stockInfo(p.stock), liked = wishlist.includes(p.id)
  const wa = waLink(productEnquiryMessage(settings.shopName, p))
  const specs = Object.entries(p.specs)

  return (
    <div className="container-x py-6">
      <nav className="mb-4 text-sm text-slate-500"><Link to="/" className="hover:text-brand">Home</Link> / {p.categorySlug && <><Link to={`/products?category=${p.categorySlug}`} className="hover:text-brand">{p.categoryName}</Link> / </>}<span className="text-ink">{p.name}</span></nav>
      <div className="grid gap-8 md:grid-cols-2">
        <Gallery p={p} />
        <div>
          {p.brand && <p className="text-sm font-medium text-brand">{p.brand}</p>}
          <h1 className="mt-1 text-2xl font-bold text-navy">{p.name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm">
            {p.reviews > 0 ? <><Stars rating={p.rating} size={16} /><span className="font-semibold">{p.rating.toFixed(1)}</span><span className="text-slate-500">({p.reviews} review{p.reviews === 1 ? '' : 's'})</span></> : <span className="text-slate-500">No reviews yet</span>}
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold text-navy">{formatPrice(p.price)}</span>
            {off > 0 && <><span className="text-slate-400 line-through">{formatPrice(p.mrp)}</span><span className="font-bold text-green-600">{off}% off</span></>}
          </div>
          <p className={`mt-2 text-sm font-semibold ${stock.cls}`}>{stock.label}</p>
          {p.stock <= 0 && <p className="mt-1 text-sm text-slate-500">This product is currently out of stock. Ask us on WhatsApp when it will be back.</p>}
          {p.description && <p className="mt-4 whitespace-pre-line text-slate-600">{p.description}</p>}
          <div className="mt-5 flex items-center gap-3">
            <span className="text-sm font-medium">Quantity</span>
            <div className="flex items-center rounded-lg border bg-white">
              <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="p-2.5 disabled:opacity-40"><Minus size={16} /></button>
              <span className="w-10 text-center font-semibold">{qty}</span>
              <button aria-label="Increase quantity" disabled={qty >= p.stock || p.stock <= 0} onClick={() => setQty(qty + 1)} className="p-2.5 disabled:opacity-40"><Plus size={16} /></button>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button disabled={p.stock <= 0} data-testid="add-to-cart" onClick={() => addToCart(p, qty)} className="btn btn-accent py-3"><ShoppingCart size={18} /> Add to Cart</button>
            <button disabled={p.stock <= 0} onClick={() => { addToCart(p, qty); nav('/checkout') }} className="btn btn-primary py-3"><Zap size={18} /> Buy Now</button>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-green-500 py-3 text-white hover:bg-green-600"><MessageCircle size={18} /> WhatsApp Enquiry</a>}
            <button onClick={() => toggleWish(p.id)} className="btn btn-outline py-3"><Heart size={18} className={liked ? 'fill-red-500 text-red-500' : ''} /> {liked ? 'Saved' : 'Wishlist'}</button>
          </div>
        </div>
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-card">
          <h2 className="mb-3 text-lg font-bold text-navy">Specifications</h2>
          {specs.length ? <dl className="divide-y text-sm">{specs.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{String(v)}</dd></div>)}</dl>
            : <p className="text-sm text-slate-500">No specifications listed.</p>}
        </div>
        <Reviews p={p} />
      </section>

      {related.length > 0 && <section className="mt-10"><SectionHeader title="Related Products" to={`/products?category=${p.categorySlug}`} /><ProductGrid products={related} loading={false} /></section>}
    </div>
  )
}
