import { useMemo, useState } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { BadgeCheck, Camera, ImageIcon, MessageSquareText, X } from 'lucide-react'
import Stars from './Stars.jsx'
import Lightbox from './Lightbox.jsx'
import ReviewForm from './ReviewForm.jsx'
import { useProductReviews, useReviewSummary } from '../hooks/useCatalog.js'
import { publicUrl } from '../services/mappers.js'
import { BUCKETS } from '../lib/constants.js'
import { fmtDate } from '../lib/utils.js'
import { distributionRows, countByStar, filterReviews, sortReviews, collectPhotos, hasPhotos, initialOf, needsFold } from '../lib/reviews.js'

const PAGE = 5
const SORTS = [['newest', 'Most recent'], ['highest', 'Highest rated'], ['lowest', 'Lowest rated']]
const photoUrl = (path) => publicUrl(BUCKETS.review, path)

function ReviewCard({ r, onPhoto }) {
  const [open, setOpen] = useState(false)
  const fold = needsFold(r.text)
  return (
    <li className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md" data-testid="review-item">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-blue-700 text-sm font-bold text-white" aria-hidden="true">{initialOf(r.name)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-navy">{r.name}</span>
            {/* shown ONLY when the database marked the review verified (a delivered order contains the product) */}
            {r.verified === true && <span data-testid="verified-badge" className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700"><BadgeCheck size={13} />Verified purchase</span>}
            <span className="ml-auto text-xs text-slate-500">{fmtDate(r.date)}</span>
          </div>
          <div className="mt-1"><Stars rating={r.rating} size={14} /></div>
          {r.text && (
            <>
              <p className={`mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600 ${fold && !open ? 'line-clamp-3' : ''}`}>{r.text}</p>
              {fold && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1 text-xs font-semibold text-brand hover:underline">{open ? 'Show less' : 'Read more'}</button>}
            </>
          )}
          {hasPhotos(r) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {r.imagePaths.map((path, k) => (
                <button key={path} type="button" onClick={() => onPhoto(r.id, k)} aria-label={`View photo ${k + 1} from ${r.name}`} className="group relative h-16 w-16 overflow-hidden rounded-lg ring-1 ring-slate-200">
                  <img src={photoUrl(path)} alt="Customer photo" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-110" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export default function Reviews({ p }) {
  const { data: reviews = [], isLoading } = useProductReviews(p.id)
  const { data: sum } = useReviewSummary(p.id)
  const reduce = useReducedMotion()
  const [star, setStar] = useState(0)
  const [photosOnly, setPhotosOnly] = useState(false)
  const [sort, setSort] = useState('newest')
  const [shown, setShown] = useState(PAGE)
  const [viewer, setViewer] = useState(null)

  const total = sum?.total ?? reviews.length
  const avg = sum?.average ?? (reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0)
  const rows = useMemo(() => distributionRows(sum?.distribution ?? countByStar(reviews), total), [sum, reviews, total])
  const photos = useMemo(() => collectPhotos(reviews, photoUrl), [reviews])
  const list = useMemo(() => sortReviews(filterReviews(reviews, { star, photosOnly }), sort), [reviews, star, photosOnly, sort])
  const filtered = star > 0 || photosOnly
  const clear = () => { setStar(0); setPhotosOnly(false); setShown(PAGE) }
  const openPhoto = (reviewId, k) => { const i = photos.findIndex((x) => x.reviewId === reviewId); if (i >= 0) setViewer(i + k) }

  return (
    <div id="reviews" className="scroll-mt-28 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-100 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-navy"><MessageSquareText size={20} className="text-brand" /> Ratings & Reviews</h2>
      {isLoading ? <div className="h-24 animate-pulse rounded bg-slate-100" /> : !total ? (
        <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">No reviews yet. Be the first to review this product.</p>
      ) : (
        <>
          <div className="grid gap-5 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 sm:p-5">
            <div className="text-center sm:px-4">
              <p className="text-5xl font-extrabold leading-none text-navy" data-testid="avg-rating">{avg.toFixed(1)}</p>
              <div className="mt-2 flex justify-center"><Stars rating={avg} size={18} /></div>
              <p className="mt-1 text-xs text-slate-500">{total} review{total === 1 ? '' : 's'}</p>
            </div>
            <div className="space-y-1" role="group" aria-label="Filter reviews by rating">
              {rows.map(({ star: s, count, pct }) => (
                <button key={s} type="button" disabled={count === 0} onClick={() => { setStar(star === s ? 0 : s); setShown(PAGE) }} aria-pressed={star === s} aria-label={`${s} star reviews: ${count}`} data-testid={`dist-${s}`}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-xs transition ${star === s ? 'bg-white shadow-sm ring-1 ring-accent' : 'hover:bg-white/70'} disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent`}>
                  <span className="w-6 shrink-0 text-left font-semibold text-slate-600">{s} ★</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <m.span className="block h-full rounded-full bg-accent" initial={reduce ? false : { width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
                  </span>
                  <span className="w-9 shrink-0 text-right tabular-nums text-slate-500">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {photos.length > 0 && (
            <section className="mt-5" aria-label="Customer photos" data-testid="review-photos">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-navy"><Camera size={16} className="text-brand" /> Customer photos <span className="font-normal text-slate-500">({photos.length})</span></h3>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {photos.slice(0, 8).map((ph, i) => {
                  const last = i === 7 && photos.length > 8
                  return (
                    <button key={ph.url + i} type="button" onClick={() => setViewer(i)} aria-label={last ? `View all ${photos.length} customer photos` : `View customer photo ${i + 1}`} className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-slate-200">
                      <img src={ph.url} alt={ph.alt} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-110" />
                      {last && <span className="absolute inset-0 flex items-center justify-center bg-navy/70 text-sm font-bold text-white">+{photos.length - 7}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <label htmlFor="rv-sort" className="sr-only">Sort reviews</label>
            <select id="rv-sort" value={sort} onChange={(e) => { setSort(e.target.value); setShown(PAGE) }} className="input !w-auto !py-1.5 text-sm" data-testid="review-sort">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {photos.length > 0 && (
              <button type="button" aria-pressed={photosOnly} onClick={() => { setPhotosOnly(!photosOnly); setShown(PAGE) }} data-testid="photos-only"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${photosOnly ? 'border-brand bg-brand/10 text-brand' : 'border-slate-300 text-slate-600 hover:border-brand hover:text-brand'}`}><ImageIcon size={14} /> With photos</button>
            )}
            {star > 0 && <button type="button" onClick={() => setStar(0)} className="chip-in inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1.5 text-sm font-medium text-amber-800">{star} star <X size={13} aria-hidden="true" /><span className="sr-only">Clear star filter</span></button>}
            <span className="ml-auto text-xs text-slate-500" aria-live="polite">{filtered ? `${list.length} of ${reviews.length} shown` : reviews.length < total ? `Latest ${reviews.length} of ${total}` : ''}</span>
          </div>

          {list.length === 0 ? (
            <div className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              No reviews match this filter.{' '}<button type="button" onClick={clear} className="font-semibold text-brand hover:underline">Clear filters</button>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {list.slice(0, shown).map((r) => <ReviewCard key={r.id} r={r} onPhoto={openPhoto} />)}
            </ul>
          )}
          {list.length > shown && <button type="button" data-testid="more-reviews" onClick={() => setShown(shown + PAGE)} className="btn btn-outline mt-4 w-full">Show more reviews ({list.length - shown} more)</button>}
        </>
      )}
      <ReviewForm product={p} />
      <Lightbox images={photos} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} />
    </div>
  )
}
