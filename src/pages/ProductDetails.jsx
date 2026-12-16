import { useMemo, useEffect, useRef, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Check, ShoppingCart, Zap, MessageCircle, BadgeCheck, Store, Truck, PackageX } from 'lucide-react'
import Stars from '../components/Stars.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import SectionHeader from '../components/SectionHeader.jsx'
import { EmptyState } from '../components/States.jsx'
import ProductGallery from '../components/ProductGallery.jsx'
import ProductBadges from '../components/ProductBadges.jsx'
import RecentlyViewed from '../components/RecentlyViewed.jsx'
import { recentlyViewed } from '../lib/recent.js'
import QtyStepper from '../components/QtyStepper.jsx'
import StockStatus from '../components/StockStatus.jsx'
import WishButton from '../components/WishButton.jsx'
import { useProduct, useRelated, useProductReviews, useReviewSummary } from '../hooks/useCatalog.js'
import { useAddToCart } from '../hooks/useAddToCart.js'
import ReviewForm from '../components/ReviewForm.jsx'
import { productEnquiryMessage } from '../lib/whatsapp.js'
import { useShop } from '../context/ShopContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { formatPrice, discountPct, savingsAmount, fmtDate } from '../lib/utils.js'
import { publicUrl } from '../services/mappers.js'
import { BUCKETS } from '../lib/constants.js'

function Reviews({ p }) {
  const { data: reviews = [], isLoading } = useProductReviews(p.id)
  const { data: sum } = useReviewSummary(p.id)
  const total = sum?.total ?? reviews.length
  const avg = sum?.average ?? (reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0)
  const count = (s) => sum?.distribution?.[s] ?? reviews.filter((r) => r.rating === s).length
  return (
    <div id="reviews" className="scroll-mt-28 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6">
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

const card = 'rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6'

function Skeleton() {
  return (
    <div className="container-x animate-pulse py-8" aria-busy="true">
      <div className="mb-5 h-4 w-64 rounded bg-slate-200" />
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div><div className="aspect-square rounded-2xl bg-slate-200" /><div className="mt-3 flex gap-2.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 w-16 rounded-xl bg-slate-200" />)}</div></div>
        <div className="space-y-4 rounded-2xl bg-white p-6 shadow-card"><div className="h-4 w-24 rounded bg-slate-200" /><div className="h-7 w-4/5 rounded bg-slate-200" /><div className="h-4 w-1/3 rounded bg-slate-200" /><div className="h-10 w-1/2 rounded bg-slate-200" /><div className="h-12 rounded-xl bg-slate-200" /></div>
      </div>
    </div>
  )
}

export default function ProductDetails() {
  const { id } = useParams()
  const { data: p, isLoading, error } = useProduct(id)
  const { data: related = [] } = useRelated(p)
  const { setCartOpen } = useShop()
  const { add, done, inCart } = useAddToCart(p)
  const nav = useNavigate()
  const { settings, waLink } = useSettings()
  const [qty, setQty] = useState(1)
  const cta = useRef(null)                  // the panel's main button: when it scrolls out of view the mobile bar appears
  const [ctaVisible, setCtaVisible] = useState(true)

  useEffect(() => { setQty(1) }, [id])
  useEffect(() => { if (p?.id) recentlyViewed.push(p.id) }, [p?.id])      // remembered on this device only (localStorage)
  useEffect(() => { if (p && p.stock > 0 && qty > p.stock) setQty(p.stock) }, [p, qty])
  const ld = useMemo(() => (p ? productLd(p, window.location.origin, settings.shopName) : null), [p, settings.shopName])
  useSeo(p ? { title: p.name, description: clip(p.description || `${p.name} available at ${settings.shopName}. ${p.categoryName}.`), image: p.images[0]?.url, type: 'product', jsonLd: ld, path: `/products/${p.id}` } : { title: 'Product', noindex: true })

  useEffect(() => {
    const el = cta.current
    if (!el || !('IntersectionObserver' in window)) return
    // the sticky site header covers the top of the viewport, so a button hidden behind it counts as out of view
    const header = Math.round(document.querySelector('header')?.getBoundingClientRect().height || 0)
    const io = new IntersectionObserver(([e]) => setCtaVisible(e.isIntersecting), { rootMargin: `-${header}px 0px -72px 0px` })
    io.observe(el)
    return () => io.disconnect()
  }, [p?.id])
  const showBar = !!p && !ctaVisible
  useEffect(() => {        // lets the floating WhatsApp button lift above the bar (see .wa-fab in index.css)
    document.body.classList.toggle('has-buybar', showBar)
    return () => document.body.classList.remove('has-buybar')
  }, [showBar])

  if (isLoading) return <Skeleton />
  if (error) return <div className="container-x py-12"><EmptyState title="Could not load this product" text="Please check your connection and try again." action={<Link to="/products" className="btn btn-primary">Browse products</Link>} /></div>
  if (!p) return <div className="container-x py-12"><EmptyState title="Product not found" text="It may have been removed or is no longer available." action={<Link to="/products" className="btn btn-primary">Browse products</Link>} /></div>

  const off = discountPct(p.price, p.mrp), save = savingsAmount(p.price, p.mrp), out = p.stock <= 0
  const wa = waLink(productEnquiryMessage(settings.shopName, p))
  const specs = Object.entries(p.specs)
  const buyNow = () => { add(qty); if (p.stock > 0) nav('/checkout') }
  const addLabel = out ? 'Out of Stock' : done ? <><Check size={18} /> Added to Cart</> : <><ShoppingCart size={18} /> Add to Cart</>
  const addCls = `btn py-3.5 text-base ${done ? '!bg-green-600 !text-white' : 'btn-accent'} ${out ? '!bg-slate-200 !text-slate-500' : ''}`

  return (
    <div className="container-x py-6 pb-28 lg:pb-10">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-slate-500"><Link to="/" className="hover:text-brand">Home</Link> / {p.categorySlug && <><Link to={`/products?category=${p.categorySlug}`} className="hover:text-brand">{p.categoryName}</Link> / </>}<span className="text-ink">{p.name}</span></nav>

      <div className="grid gap-6 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="md:col-start-1 md:row-start-1"><ProductGallery product={p} /></div>

        {/* purchase panel: sticky beside the content on large screens */}
        <aside aria-label="Purchase options" className="md:col-start-2 md:row-start-1 lg:row-span-2 lg:sticky lg:top-28 lg:self-start" data-testid="buy-panel">
          <div className={card}>
            <ProductBadges product={p} max={3} className="mb-2" />
            {p.brand && <p className="text-sm font-semibold text-brand">{p.brand}</p>}
            <h1 className="mt-0.5 text-2xl font-bold leading-tight text-navy">{p.name}</h1>
            <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm hover:text-brand" data-testid="rating-link">
              {p.reviews > 0 ? <><Stars rating={p.rating} size={16} /><span className="font-semibold">{p.rating.toFixed(1)}</span><span className="text-slate-500">({p.reviews} review{p.reviews === 1 ? '' : 's'})</span></> : <span className="text-slate-500">No reviews yet · be the first to review</span>}
            </a>

            <div className="mt-4 border-t pt-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-4xl font-extrabold text-navy" data-testid="price">{formatPrice(p.price)}</span>
                {off > 0 && <><span className="text-lg text-slate-400 line-through" data-testid="mrp">{formatPrice(p.mrp)}</span><span className="rounded-md bg-green-50 px-2 py-0.5 text-sm font-bold text-green-700" data-testid="off">{off}% OFF</span></>}
              </div>
              {save > 0 && <p className="mt-1.5 text-sm font-semibold text-green-700" data-testid="savings">You save {formatPrice(save)} on MRP</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><StockStatus stock={p.stock} className="!text-sm" />{p.sku && <span className="text-xs text-slate-400">SKU: {p.sku}</span>}</div>
              {out && <p className="mt-2 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><PackageX size={18} className="mt-0.5 shrink-0 text-slate-400" /> This product is currently out of stock. Ask us on WhatsApp when it will be back.</p>}
            </div>

            {!out && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-sm font-medium text-slate-700">Quantity</span>
                <QtyStepper value={qty} max={p.stock} onChange={setQty} />
                {inCart > 0 && <span className="text-xs text-slate-500">{inCart} already in your cart</span>}
              </div>
            )}
            <div ref={cta} className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" disabled={out} data-testid="add-to-cart" onClick={() => add(qty)} className={addCls}>{addLabel}</button>
              <button type="button" disabled={out} data-testid="buy-now" onClick={buyNow} className="btn btn-primary py-3.5 text-base"><Zap size={18} /> Buy Now</button>
            </div>
            {done && <button type="button" onClick={() => setCartOpen(true)} className="mt-2 text-sm font-semibold text-brand hover:underline" data-testid="view-cart-link">View cart →</button>}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <WishButton id={p.id} name={p.name} variant="button" className="py-3" />
              {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="btn bg-green-500 py-3 text-white hover:bg-green-600"><MessageCircle size={18} /> WhatsApp</a> : <span />}
            </div>

            {!out && (
              <ul className="mt-5 space-y-3 border-t pt-4 text-sm" aria-label="Pickup and delivery" data-testid="delivery-info">
                <li className="flex gap-3"><Store size={20} className="mt-0.5 shrink-0 text-brand" /><div><p className="font-semibold text-navy">Pick up from our shop</p><p className="text-slate-500">{settings.address}</p>{settings.hours && <p className="text-slate-500">{settings.hours}</p>}</div></li>
                <li className="flex gap-3"><Truck size={20} className="mt-0.5 shrink-0 text-brand" /><div><p className="font-semibold text-navy">Home delivery</p><p className="text-slate-500">Delivery details are confirmed by the shop when you order.{settings.codEnabled ? ' Cash on Delivery is available.' : ''}</p></div></li>
              </ul>
            )}
          </div>
        </aside>

        <div className="space-y-6 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-2">
          {p.description && (
            <section className={card} aria-labelledby="desc-h"><h2 id="desc-h" className="mb-3 text-lg font-bold text-navy">Description</h2><p className="whitespace-pre-line leading-relaxed text-slate-600">{p.description}</p></section>
          )}
          {specs.length > 0 && (
            <section className={card} aria-labelledby="spec-h" data-testid="specs"><h2 id="spec-h" className="mb-3 text-lg font-bold text-navy">Specifications</h2>
              <dl className="overflow-hidden rounded-xl text-sm ring-1 ring-slate-100">{specs.map(([k, v], i) => <div key={k} className={`flex justify-between gap-4 px-4 py-2.5 ${i % 2 ? 'bg-white' : 'bg-slate-50'}`}><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-navy">{String(v)}</dd></div>)}</dl>
            </section>
          )}
          <Reviews p={p} />
        </div>
      </div>

      {related.length > 0 && <section className="mt-12" aria-label="Related products"><SectionHeader title="Related Products" to={`/products?category=${p.categorySlug}`} /><ProductGrid products={related} loading={false} /></section>}
      <RecentlyViewed key={p.id} excludeId={p.id} />

      {/* mobile / tablet: sticky purchase bar, shown once the panel's own buttons have scrolled out of view */}
      <div data-testid="sticky-bar" aria-hidden={!showBar}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_rgba(16,24,39,.12)] backdrop-blur transition-[transform,visibility] duration-300 lg:hidden ${showBar ? 'translate-y-0' : 'invisible translate-y-full'}`}>
        <div className="container-x flex items-center gap-3 py-2.5">
          <div className="min-w-0 leading-tight"><p className="text-lg font-extrabold text-navy">{formatPrice(p.price)}</p>{off > 0 && <p className="text-[11px] text-slate-400"><span className="line-through">{formatPrice(p.mrp)}</span> <span className="font-bold text-green-700">{off}% off</span></p>}</div>
          {!out && <QtyStepper compact value={qty} max={p.stock} onChange={setQty} className="ml-auto shrink-0" />}
          <button type="button" disabled={out} data-testid="sticky-add" onClick={() => add(qty)} tabIndex={showBar ? 0 : -1}
            className={`btn h-11 flex-1 ${out ? 'ml-auto' : ''} ${done ? '!bg-green-600 !text-white' : 'btn-accent'} ${out ? '!bg-slate-200 !text-slate-500' : ''}`}>
            {out ? 'Out of Stock' : done ? <><Check size={17} /> Added</> : <><ShoppingCart size={17} /> Add to Cart</>}
          </button>
        </div>
      </div>
    </div>
  )
}
