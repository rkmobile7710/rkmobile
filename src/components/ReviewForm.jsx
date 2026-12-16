import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Star, ImagePlus, X, BadgeCheck, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useShop } from '../context/ShopContext.jsx'
import { fetchMyReview, fetchVerifiedEligibility, submitReview, deleteMyReview } from '../services/reviews.js'
import { validateImage } from '../services/storage.js'
import { friendlyError } from '../lib/errors.js'

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

export default function ReviewForm({ product }) {
  const { user, loading } = useAuth()
  const { notify } = useShop()
  const qc = useQueryClient()
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [files, setFiles] = useState([])             // [{ file, url }]
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef()
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const mine = useQuery({ queryKey: ['my-review', user?.id, product.id], queryFn: () => fetchMyReview(user.id, product.id), enabled: !!user })
  const eligible = useQuery({ queryKey: ['verified-eligible', user?.id, product.id], queryFn: () => fetchVerifiedEligibility(user.id, product.id), enabled: !!user })
  const refresh = () => ['reviews', 'review-summary', 'my-review', 'product', 'products-page', 'catalogue', 'home-products', 'related', 'products-by-ids', 'testimonials'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))

  if (loading) return null
  if (!user) return (
    <div className="mt-5 rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-600">
      <Link to={`/login?next=${encodeURIComponent(`/products/${product.id}#reviews`)}`} className="font-semibold text-brand">Log in</Link> to write a review.
    </div>)
  if (mine.isLoading) return <div className="mt-5 h-16 animate-pulse rounded-lg bg-slate-100" />

  if (mine.data) {
    const r = mine.data
    return (
      <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm" data-testid="my-review">
        <p className="font-semibold text-green-900">You reviewed this product ({r.rating}★){r.is_verified ? ' · Verified purchase' : ''}</p>
        {r.status === 'hidden' && <p className="mt-1 text-xs text-amber-700">This review is currently hidden by the shop.</p>}
        {r.comment && <p className="mt-1 text-slate-700">{r.comment}</p>}
        <button className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-red-600"
          onClick={async () => { try { await deleteMyReview(r); refresh(); notify('Your review was deleted') } catch (e) { notify(friendlyError(e)) } }}>
          <Trash2 size={13} /> Delete my review (you can write a new one)</button>
      </div>)
  }

  const pick = (e) => {
    setErr('')
    const next = [...files]
    for (const f of Array.from(e.target.files)) {
      const problem = validateImage(f)
      if (problem) { setErr(`${f.name}: ${problem}`); continue }
      if (next.length >= 3) { setErr('You can add up to 3 photos'); break }
      next.push({ file: f, url: URL.createObjectURL(f) })
    }
    setFiles(next); e.target.value = ''
  }
  const drop = (i) => { URL.revokeObjectURL(files[i].url); setFiles(files.filter((_, n) => n !== i)) }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!rating) return setErr('Please choose a star rating')
    setErr(''); setBusy(true)
    try {
      await submitReview({ userId: user.id, productId: product.id, rating, comment, files: files.map((f) => f.file) })
      files.forEach((f) => URL.revokeObjectURL(f.url)); setFiles([]); setRating(0); setComment('')
      refresh(); notify('Thank you! Your review is published')
    } catch (ex) { setErr(friendlyError(ex)) } finally { setBusy(false) }
  }

  const shown = hover || rating
  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-3 rounded-lg border p-4" aria-label="Write a review">
      <h3 className="font-semibold text-navy">Write a review</h3>
      {eligible.data
        ? <p className="flex items-center gap-1.5 text-xs font-medium text-green-700"><BadgeCheck size={15} /> You bought this product: your review will show a Verified purchase badge.</p>
        : !eligible.isLoading && <p className="text-xs text-slate-500">The Verified purchase badge is added only when you have a delivered order of this product.</p>}
      <div>
        <div role="radiogroup" aria-label="Your rating" className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} className="p-0.5">
              <Star size={28} className={n <= shown ? 'fill-accent text-accent' : 'text-slate-300'} />
            </button>))}
          <span className="ml-2 text-sm text-slate-600">{LABELS[shown]}</span>
        </div>
      </div>
      <div>
        <label htmlFor="rv-text" className="mb-1 block text-sm font-medium">Your review <span className="font-normal text-slate-400">(optional)</span></label>
        <textarea id="rv-text" rows={3} maxLength={2000} className="input" placeholder="What did you like or dislike?" value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      <div>
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <div key={f.url} className="relative h-16 w-16 overflow-hidden rounded-md border">
              <img src={f.url} alt={`Review photo ${i + 1}`} className="h-full w-full object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => drop(i)} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"><X size={12} /></button>
            </div>))}
          {files.length < 3 && (
            <button type="button" onClick={() => fileRef.current.click()} className="flex h-16 w-16 flex-col items-center justify-center rounded-md border-2 border-dashed border-slate-300 text-[11px] text-slate-500 hover:border-brand hover:text-brand"><ImagePlus size={18} />Photo</button>)}
        </div>
        <input ref={fileRef} data-testid="review-photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
        <p className="mt-1 text-xs text-slate-400">Optional. Up to 3 photos, JPG/PNG/WebP, up to 10 MB each (resized automatically).</p>
      </div>
      {err && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-700">{err}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button>
    </form>
  )
}
