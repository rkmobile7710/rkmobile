const cls = {
  Pending: 'bg-amber-100 text-amber-800', Confirmed: 'bg-blue-100 text-blue-800', Processing: 'bg-indigo-100 text-indigo-800',
  'Ready for Pickup': 'bg-teal-100 text-teal-800', Shipped: 'bg-purple-100 text-purple-800', Delivered: 'bg-green-100 text-green-800', Cancelled: 'bg-red-100 text-red-800',
  New: 'bg-amber-100 text-amber-800', Contacted: 'bg-blue-100 text-blue-800', 'In progress': 'bg-indigo-100 text-indigo-800', Completed: 'bg-green-100 text-green-800',
  approved: 'bg-green-100 text-green-800', hidden: 'bg-slate-200 text-slate-700',
}
export default function StatusBadge({ s }) {
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls[s] || 'bg-slate-100 text-slate-700'}`}>{s}</span>
}
