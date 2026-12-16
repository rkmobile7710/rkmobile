import { useMemo, useState } from 'react'
import { MessageCircle, Phone, Trash2, CalendarCheck } from 'lucide-react'
import { usePaged } from '../../hooks/usePaged.js'
import Pagination from '../../components/Pagination.jsx'
import { useAdmin } from '../context/AdminContext.jsx'
import { PageHeader, ConfirmDialog, TableWrap, Th, Td, Empty, SearchInput, FilterTabs, SummaryStrip, Avatar } from '../components/ui.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { BOOKING_STATUS_LIST, BOOKING_STATUS_LABEL } from '../../lib/constants.js'
import { customerWaUrl } from '../../lib/whatsapp.js'
import { fmtDate } from '../../lib/utils.js'

export default function Bookings() {
  const { bookings, settings, setBookingStatus, deleteBooking, notify } = useAdmin()
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [del, setDel] = useState(null)
  const list = useMemo(() => bookings.filter((b) => (!st || b.status === st) && `${b.ref} ${b.name} ${b.phone} ${b.service} ${b.device}`.toLowerCase().includes(q.toLowerCase())), [bookings, q, st])
  const pg = usePaged(list, 20, `${q}|${st}`)
  const fresh = bookings.filter((b) => b.status === 'new').length
  const n = (s) => bookings.filter((b) => b.status === s).length
  const change = async (b, status) => { if (await setBookingStatus(b.id, status)) notify(`Booking ${b.ref} marked ${BOOKING_STATUS_LABEL[status]}`) }
  return (
    <>
      <PageHeader title="Service Bookings" subtitle={`${bookings.length} bookings · ${fresh} new`} />
      <SummaryStrip items={[['All bookings', bookings.length], ['New', fresh, 'text-amber-600'], ['In progress', n('in_progress'), 'text-indigo-600'], ['Completed', n('completed'), 'text-green-700']]} />
      <FilterTabs label="Filter by status" value={st} onChange={setSt} items={[['', 'All', bookings.length], ...BOOKING_STATUS_LIST.map(([v, l]) => [v, l, n(v)])]} />
      <div className="mb-4 flex flex-wrap gap-3"><SearchInput label="Search bookings" placeholder="Name, phone, service, ref…" value={q} onChange={setQ} /></div>
      {!list.length ? <Empty icon={CalendarCheck} text={bookings.length ? 'No bookings match your filters.' : 'No service bookings yet. Customer requests from the Services page appear here.'} /> : (
        <TableWrap><thead><tr><Th>Ref</Th><Th>Customer</Th><Th>Service</Th><Th>Details</Th><Th>Date</Th><Th>Status</Th><Th>Actions</Th></tr></thead><tbody>
          {pg.rows.map((b) => {
            const wa = customerWaUrl(b.phone, `Hello ${b.name}, this is ${settings.shopName} about your booking (${b.ref}) for ${b.service}.`)
            return (
              <tr key={b.id} data-testid="booking-row">
                <Td className="font-mono text-xs font-bold">{b.ref}</Td>
                <Td><div className="flex items-center gap-2.5"><Avatar name={b.name} className="hidden md:flex" /><div><p className="font-medium">{b.name}</p><p className="text-xs text-slate-500">{b.phone}{b.userId ? '' : ' · guest'}</p></div></div></Td>
                <Td>{b.service}{b.device && <p className="text-xs text-slate-500">{b.device}</p>}</Td>
                <Td className="max-w-[240px]"><p className="line-clamp-3 whitespace-pre-line text-xs text-slate-600">{b.details || '-'}</p></Td>
                <Td>{fmtDate(b.date)}</Td>
                <Td><div className="flex flex-col items-end gap-1.5 md:items-start"><StatusBadge s={BOOKING_STATUS_LABEL[b.status]} />
                  <select aria-label={`Status of booking ${b.ref}`} className="input !w-auto !py-1 text-xs" value={b.status} onChange={(e) => change(b, e.target.value)}>
                    {BOOKING_STATUS_LIST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></Td>
                <Td><div className="flex gap-1">
                  <a aria-label={`Call ${b.name}`} href={`tel:+91${b.phone}`} className="rounded-lg p-2 hover:bg-slate-100"><Phone size={16} /></a>
                  {wa && <a aria-label={`WhatsApp ${b.name}`} href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-green-600 hover:bg-green-50"><MessageCircle size={16} /></a>}
                  <button aria-label={`Delete booking ${b.ref}`} className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => setDel(b)}><Trash2 size={16} /></button></div></Td>
              </tr>)
          })}
        </tbody></TableWrap>)}
      <Pagination page={pg.page} pageSize={pg.size} total={pg.total} onChange={pg.setPage} />
      {del && <ConfirmDialog title="Delete booking?" confirmText="Delete booking" text={`Booking ${del.ref} from ${del.name} will be permanently removed.`} onClose={() => setDel(null)} onConfirm={async () => { if (await deleteBooking(del.id)) notify('Booking deleted') }} />}
    </>
  )
}
