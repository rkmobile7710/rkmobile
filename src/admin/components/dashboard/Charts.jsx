// Small single-series charts drawn with plain elements (no chart library needed).
import { useState } from 'react'
import { LineChart, ShoppingBag } from 'lucide-react'
import { Panel, Nothing, More } from './parts.jsx'
import { dailySeries, statusBreakdown, niceMax, shortRupees } from '../../lib/stats.js'
import { formatPrice } from '../../../lib/utils.js'

const label = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const orderWord = (n) => `${n} order${n === 1 ? '' : 's'}`

export function SalesChart({ orders, className }) {
  const [range, setRange] = useState(7)
  const [active, setActive] = useState(null)
  const [table, setTable] = useState(false)
  const days = dailySeries(orders, range)
  const total = days.reduce((s, d) => s + d.sales, 0)
  const max = niceMax(Math.max(...days.map((d) => d.sales)))
  const shown = active === null ? null : days[active]
  const pill = (on) => `rounded-md px-3 py-1 text-xs font-semibold transition ${on ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-navy'}`
  return (
    <Panel testId="sales-chart" title="Sales Overview" className={className} note="Order value by order date. Cancelled and refunded orders are left out."
      action={<div role="group" aria-label="Sales period" className="flex rounded-lg bg-slate-100 p-1">{[7, 30].map((n) => <button key={n} aria-pressed={range === n} className={pill(range === n)} onClick={() => { setRange(n); setActive(null) }}>{n} days</button>)}</div>}>
      {!total ? <Nothing icon={LineChart} text={`No sales in the last ${range} days.`} /> : (
        <>
          <p className="mb-3 text-sm text-slate-500" aria-live="polite">
            <span className="text-xl font-extrabold text-navy">{formatPrice(shown ? shown.sales : total)}</span>{' '}
            {shown ? `on ${label(shown.date)} · ${orderWord(shown.count)} placed` : `in the last ${range} days`}</p>
          {table ? (
            <div className="max-h-56 overflow-y-auto"><table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-1">Date</th><th>Orders</th><th className="text-right">Sales</th></tr></thead>
              <tbody>{days.map((d) => <tr key={d.key} className="border-t border-slate-100"><td className="py-1.5">{label(d.date)}</td><td>{d.count}</td><td className="text-right">{formatPrice(d.sales)}</td></tr>)}</tbody>
            </table></div>
          ) : (
            <div className="flex gap-2">
              <div aria-hidden="true" className="flex h-48 flex-col justify-between text-right text-[11px] leading-none text-slate-500"><span>{shortRupees(max)}</span><span>{shortRupees(max / 2)}</span><span>₹0</span></div>
              <div className="min-w-0 flex-1">
                <div className="relative h-48" onMouseLeave={() => setActive(null)}>
                  <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between"><i className="border-t border-slate-100" /><i className="border-t border-slate-100" /><i className="border-t border-slate-200" /></div>
                  <div className={`relative flex h-full items-end ${range === 7 ? 'gap-3' : 'gap-0.5'}`}>
                    {days.map((d, i) => (
                      <button key={d.key} type="button" data-testid="sales-bar" aria-label={`${label(d.date)}: ${formatPrice(d.sales)}, ${orderWord(d.count)} placed`}
                        onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} onClick={() => setActive(i)}
                        className={`flex h-full min-w-0 flex-1 items-end justify-center rounded-t ${active === i ? 'bg-slate-100/70' : ''}`}>
                        <span className={`w-full max-w-[40px] rounded-t transition-all duration-300 ${active === i ? 'bg-blue-700' : 'bg-brand'}`} style={{ height: d.sales ? `max(3px, ${(d.sales / max) * 100}%)` : 0 }} />
                      </button>))}
                  </div>
                </div>
                <div aria-hidden="true" className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                  {(range === 7 ? days : [days[0], days[10], days[19], days[29]]).map((d) => <span key={d.key} className={range === 7 ? 'flex-1 text-center' : ''}>{range === 7 ? d.date.toLocaleDateString('en-IN', { weekday: 'short' }) : label(d.date)}</span>)}
                </div>
              </div>
            </div>)}
          <button type="button" onClick={() => setTable(!table)} className="mt-3 self-start text-xs font-semibold text-brand hover:underline">{table ? 'Show chart' : 'Show as table'}</button>
        </>)}
    </Panel>
  )
}

export function OrdersChart({ orders }) {
  const rows = statusBreakdown(orders)
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <Panel testId="orders-chart" title="Orders Overview" note="Orders by current status" action={<More to="/admin/orders" />}>
      {!orders.length ? <Nothing icon={ShoppingBag} text="No orders yet." /> : (
        <ul className="space-y-3">{rows.map((r) => (
          <li key={r.value} title={`${r.label}: ${orderWord(r.count)} (${Math.round((r.count / orders.length) * 100)}%)`} className="group">
            <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-slate-600">{r.label}</span><span className="font-bold text-navy">{r.count}</span></div>
            <div aria-hidden="true" className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand transition-all group-hover:bg-blue-700" style={{ width: `${(r.count / max) * 100}%` }} /></div>
          </li>))}</ul>)}
    </Panel>
  )
}
