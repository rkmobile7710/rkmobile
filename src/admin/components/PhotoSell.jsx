import { useState } from 'react'
import { Camera } from 'lucide-react'
import { supabase } from '../../lib/supabase.js'

// Shrinks the camera photo so the upload is small and quick.
export async function shrink(file) {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 1280 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8).split(',')[1]
}

export default function PhotoSell({ products, notify, onFound }) {
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const input = e.target, file = input.files[0]
    if (!file) return
    setBusy(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const r = await fetch('/api/identify', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ image: await shrink(file), products: products.map(({ id, name }) => ({ id, name })) }) })
      const out = await r.json().catch(() => ({ error: `Photo server did not reply properly (code ${r.status})` }))
      if (!r.ok) throw new Error(out.error)
      const product = products.find((p) => String(p.id) === String(out.id))
      if (!product) notify(`Product not matched (${out.seen || 'unclear photo'}). Use the minus button.`, 'err')
      else if (!product.stock) notify(`${product.name} is out of stock`, 'err')
      else onFound({ product, qty: 1, imei: out.imei || '' })
    } catch (err) { notify(err.message || 'Could not read the photo', 'err') }
    input.value = ''; setBusy(false)
  }
  return (
    <label className="btn btn-primary cursor-pointer"><Camera size={16} /> {busy ? 'Checking photo…' : 'Sell by photo'}
      <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={pick} />
    </label>
  )
}
