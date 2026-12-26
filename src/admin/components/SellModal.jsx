import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { Modal, Field } from './ui.jsx'
import BillSheet from './BillSheet.jsx'
import { summarise } from '../../lib/stock.js'
import { billTotal } from '../../lib/bill.js'
import { supabase } from '../../lib/supabase.js'
import { formatPrice } from '../../lib/utils.js'

export default function SellModal({ product, qty, imei = '', onClose, onSold }) {
  const [f, setF] = useState({ qty, cost: '', sell: product.price, name: '', mobile: '', imei })
  const [bill, setBill] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // Buying price of the oldest lot still in stock (same rule as Purchases & Stock).
  useEffect(() => {
    supabase.from('stock_batches').select('*').eq('product_id', product.id).then(({ data }) => {
      const lot = data && summarise([product], data)[0].lots.filter((l) => l.remaining > 0).pop()
      if (lot) setF((v) => (v.cost === '' ? { ...v, cost: lot.cost_price } : v))
    })
  }, [product.id])
  useEffect(() => { document.body.classList.toggle('printing-bill', !!bill); return () => document.body.classList.remove('printing-bill') }, [bill])

  const profit = (f.sell - f.cost) * f.qty
  const sell = async (e) => {
    e.preventDefault()
    if (!(Number.isInteger(Number(f.qty)) && f.qty > 0 && f.qty <= product.stock) || f.cost === '' || !(f.cost >= 0) || !(f.sell > 0)) return setError('Check quantity, buying price and selling price')
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc('admin_sell', { p_product: product.id, p_qty: Number(f.qty), p_cost: Number(f.cost), p_sell: Number(f.sell), p_name: f.name.trim(), p_mobile: f.mobile.trim(), p_imei: f.imei.trim() })
    setBusy(false)
    if (error) return setError(error.message)
    setBill(data); onSold()
  }

  const input = (k, label, props) => <Field label={label}><input className="input" value={f[k]} onChange={set(k)} {...props} /></Field>
  const num = { type: 'number', min: 0, step: 'any' }
  const share = bill && `RK MOBILE\nBill #${bill.bill_no}\n${bill.data.items[0].name} x ${bill.data.items[0].qty}\nTotal: ${formatPrice(billTotal(bill.data.items))}`
  return (
    <>
      <Modal wide title={bill ? `Bill ${bill.bill_no}` : `Sell: ${product.name}`} onClose={onClose}
        footer={bill && <>
          <a className="btn btn-outline" target="_blank" rel="noreferrer" href={`https://wa.me/${/^\d{10}$/.test(bill.data.mobile) ? '91' + bill.data.mobile : ''}?text=${encodeURIComponent(share)}`}>WhatsApp</a>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>
        </>}>
        {bill ? <><p className="mb-2 font-semibold text-navy">Profit: {formatPrice(bill.profit)}</p><BillSheet bill={bill} /></> : (
          <form onSubmit={sell} noValidate className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">{input('qty', 'Quantity', num)}{input('cost', 'Buying price, 1 piece (₹)', num)}{input('sell', 'Selling price, 1 piece (₹)', num)}</div>
            {f.cost !== '' && <p className={`text-lg font-bold ${profit < 0 ? 'text-red-600' : 'text-green-700'}`}>Profit: {formatPrice(profit)}</p>}
            <div className="grid gap-3 sm:grid-cols-3">{input('name', 'Customer name', { maxLength: 48 })}{input('mobile', 'Mobile', { maxLength: 15 })}{input('imei', 'IMEI no.', { maxLength: 40 })}</div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Sell and make bill'}</button>
          </form>)}
      </Modal>
      {bill && createPortal(<div className="bill-print"><BillSheet bill={bill} /></div>, document.body)}
    </>
  )
}
