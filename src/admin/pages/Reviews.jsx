import { useState, useMemo } from 'react'
import { Eye, EyeOff, Trash2, BadgeCheck, MessageSquareText, Maximize2 } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, ConfirmDialog, Modal, StatusBadge, Card, Empty, SearchInput, FilterTabs, SummaryStrip, Avatar } from '../components/ui.jsx'
import Stars from '../../components/Stars.jsx'
import { fmtDate } from '../../lib/utils.js'

function Photos({ urls, onOpen, size = 'h-16 w-16' }) {
  if (!urls.length) return null
  return <div className="mt-2 flex flex-wrap gap-2">{urls.map((u, i) => (
    <button key={u} type="button" aria-label={`Open customer photo ${i + 1}`} onClick={() => onOpen(u)} className={`group relative overflow-hidden rounded-lg ring-1 ring-slate-200 ${size}`}>
      <img src={u} alt="Customer upload" loading="lazy" className="h-full w-full object-cover" /><span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100"><Maximize2 size={16} /></span></button>))}</div>
}

export default function Reviews() {
  const { reviews, setReviewStatus, deleteReview, notify } = useAdmin()
  const [filter, setFilter] = useState(''); const [stars, setStars] = useState(''); const [q, setQ] = useState('')
  const [del, setDel] = useState(null); const [photo, setPhoto] = useState(null); const [detail, setDetail] = useState(null)
  const list = useMemo(() => reviews.filter((r) => (!filter || r.status === filter) && (!stars || r.rating === Number(stars))
    && `${r.customer} ${r.productName} ${r.text}`.toLowerCase().includes(q.toLowerCase())), [reviews, filter, stars, q])
  const pg = usePaged(list, 20, `${filter}|${stars}|${q}`)
  const count = (s) => reviews.filter((r) => r.status === s).length
  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '—'
  const current = detail && reviews.find((r) => r.id === detail)
  const toggle = async (r) => {
    const next = r.status === 'approved' ? 'hidden' : 'approved'
    if (await setReviewStatus(r.id, next)) notify(next === 'hidden' ? 'Review hidden' : 'Review approved')
  }
  const actions = (r) => (
    <>
      <button className="btn btn-outline" onClick={() => toggle(r)}>{r.status === 'approved' ? <><EyeOff size={16} /> Hide</> : <><Eye size={16} /> Approve</>}</button>
      <button aria-label="Delete review" title="Delete" className="btn btn-outline !px-3 text-red-600 hover:!border-red-300 hover:!text-red-700" onClick={() => setDel(r)}><Trash2 size={16} /></button>
    </>)
  return (
    <>
      <PageHeader title="Reviews" subtitle="Moderate customer reviews. Hidden reviews are removed from the website and from product ratings." />
      {reviews.length > 0 && <SummaryStrip items={[['All reviews', reviews.length], ['Average rating', avg, 'text-amber-700'], ['Approved', count('approved'), 'text-green-700'], ['Hidden', count('hidden')]]} />}
      <FilterTabs label="Filter by status" value={filter} onChange={setFilter} items={[['', 'All', reviews.length], ['approved', 'Approved', count('approved')], ['hidden', 'Hidden', count('hidden')]]} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput label="Search reviews" placeholder="Customer, product or review text…" value={q} onChange={setQ} />
        <select aria-label="Filter by rating" className="input !w-auto" value={stars} onChange={(e) => setStars(e.target.value)}><option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}</select>
      </div>
      {!list.length ? <Empty icon={MessageSquareText} text={reviews.length ? 'No reviews match your filters.' : 'No customer reviews yet.'} action={reviews.length > 0 && <button className="btn btn-outline" onClick={() => { setQ(''); setFilter(''); setStars('') }}>Clear filters</button>} /> : <div className="space-y-3">{pg.rows.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 gap-3">
                <Avatar name={r.customer} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-navy">{r.customer}</span><Stars rating={r.rating} size={16} /><StatusBadge s={r.status} />
                    {r.verified && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><BadgeCheck size={14} />Verified purchase</span>}</div>
                  <p className="text-xs text-slate-500">on <span className="font-medium text-slate-700">{r.productName}</span> · {fmtDate(r.date)}</p>
                  {r.text && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm">{r.text}</p>}
                  <Photos urls={r.images} onOpen={setPhoto} />
                  <button type="button" className="mt-2 text-xs font-semibold text-brand hover:underline" onClick={() => setDetail(r.id)}>View details</button>
                </div>
              </div>
              <div className="flex gap-2">{actions(r)}</div>
            </div>
          </Card>))}</div>}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {current && (
        <Modal title="Review details" subtitle={`${current.customer} on ${current.productName}`} onClose={() => setDetail(null)} footer={actions(current)}>
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Stars rating={current.rating} size={18} /><span className="font-semibold">{current.rating} / 5</span><StatusBadge s={current.status} />
              {current.verified && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><BadgeCheck size={14} />Verified purchase</span>}</div>
            <p className="text-xs text-slate-500">Posted {fmtDate(current.date)}</p>
            {current.text ? <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3">{current.text}</p> : <p className="text-slate-500">The customer left a rating without a comment.</p>}
            <Photos urls={current.images} onOpen={setPhoto} size="h-24 w-24" />
            <p className="text-xs text-slate-500">{current.status === 'approved' ? 'Visible on the website and counted in the product rating.' : 'Hidden from the website and not counted in the product rating.'}</p>
          </div>
        </Modal>)}
      {photo && <Modal wide title="Customer photo" onClose={() => setPhoto(null)}><img src={photo} alt="Customer upload, full size" className="mx-auto max-h-[70vh] rounded-lg object-contain" /></Modal>}
      {del && <ConfirmDialog title="Delete review?" confirmText="Delete review" text="This review will be permanently removed. If you only want it off the website, use Hide instead." onClose={() => { setDel(null) }} onConfirm={async () => { if (await deleteReview(del)) { notify('Review deleted'); setDetail(null) } }} />}
    </>
  )
}
