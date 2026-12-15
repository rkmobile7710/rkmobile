import { useState } from 'react'
import { Eye, EyeOff, Trash2, BadgeCheck } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, ConfirmDialog, StatusBadge, Card, Empty } from '../components/ui.jsx'
import Stars from '../../components/Stars.jsx'
import { fmtDate } from '../../lib/utils.js'

export default function Reviews() {
  const { reviews, setReviewStatus, deleteReview, notify } = useAdmin()
  const [filter, setFilter] = useState(''); const [del, setDel] = useState(null)
  const list = reviews.filter((r) => !filter || r.status === filter)
  const pg = usePaged(list, 20, filter)
  return (
    <>
      <PageHeader title="Reviews" subtitle="Moderate customer reviews. Hidden reviews are removed from the website and from product ratings." />
      <div className="mb-4 flex gap-2">{[['', 'All'], ['approved', 'Approved'], ['hidden', 'Hidden']].map(([v, l]) => <button key={l} onClick={() => setFilter(v)} className={`btn ${filter === v ? 'btn-primary' : 'btn-outline'}`}>{l}</button>)}</div>
      {!list.length ? <Empty text={reviews.length ? 'No reviews match this filter.' : 'No customer reviews yet.'} /> : <div className="space-y-3">{pg.rows.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><div className="flex flex-wrap items-center gap-2"><Stars rating={r.rating} size={16} /><StatusBadge s={r.status} />
                {r.verified && <span className="flex items-center gap-1 text-xs font-medium text-green-700"><BadgeCheck size={14} />Verified purchase</span>}</div>
                {r.text && <p className="mt-2 text-sm">{r.text}</p>}
                <p className="mt-1 text-xs text-slate-500">{r.customer} on {r.productName} · {fmtDate(r.date)}</p>
                {r.images.length > 0 && <div className="mt-2 flex gap-2">{r.images.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="Customer upload" loading="lazy" className="h-14 w-14 rounded-md object-cover" /></a>)}</div>}</div>
              <div className="flex gap-2">
                {r.status === 'approved'
                  ? <button className="btn btn-outline" onClick={async () => { if (await setReviewStatus(r.id, 'hidden')) notify('Review hidden') }}><EyeOff size={16} /> Hide</button>
                  : <button className="btn btn-outline" onClick={async () => { if (await setReviewStatus(r.id, 'approved')) notify('Review approved') }}><Eye size={16} /> Approve</button>}
                <button aria-label="Delete review" className="btn btn-outline !px-3 text-red-600" onClick={() => setDel(r)}><Trash2 size={16} /></button>
              </div>
            </div>
          </Card>))}</div>}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {del && <ConfirmDialog title="Delete review?" text="This review will be permanently removed." onClose={() => setDel(null)} onConfirm={async () => { if (await deleteReview(del)) notify('Review deleted') }} />}
    </>
  )
}
