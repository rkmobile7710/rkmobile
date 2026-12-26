import { useState } from 'react'
import { Camera } from 'lucide-react'
import { shrink } from './PhotoSell.jsx'
import { supabase } from '../../lib/supabase.js'

// Sends a photo to /api/identify and returns what it could read.
export async function describePhoto(file, products, categories) {
  const image = await shrink(file)
  const { data: { session } } = await supabase.auth.getSession()
  const r = await fetch('/api/identify', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` },
    body: JSON.stringify({ image, products: products.map(({ id, name }) => ({ id, name })), categories: categories.map(({ id, name }) => ({ id, name })) }) })
  const out = await r.json().catch(() => ({ error: `Photo server did not reply properly (code ${r.status})` }))
  if (!r.ok || out.error) throw new Error(out.error || `Photo error (code ${r.status})`)
  return { out, image }
}

export function detailsFrom(out, categories) {
  return {
    name: out.name || '', brand: out.brand || '', description: out.description || '',
    category: categories.find((c) => String(c.id) === String(out.category))?.id || '',
    mrp: Number(out.mrp) > 0 ? Number(out.mrp) : '',
    specList: Object.entries(out.specs || {}).map(([k, v]) => ({ k, v: String(v) })),
  }
}

// Photo -> filled product form. Nothing is saved until the admin presses the form's button.
export default function PhotoAdd({ products, categories, notify, onReady }) {
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const input = e.target, file = input.files[0]
    if (!file) return
    setBusy(true)
    try {
      const { out, image } = await describePhoto(file, products, categories)
      const old = products.find((p) => String(p.id) === String(out.id))
      if (old) {
        notify(`Already in your list: ${old.name}. Change the stock quantity and save.`)
        onReady(old)
      } else {
        const photo = new File([Uint8Array.from(atob(image), (c) => c.charCodeAt(0))], 'photo.jpg', { type: 'image/jpeg' })
        if (!out.name) notify('Could not read details from this photo. Take a closer photo of the box.', 'err')
        onReady({
          ...detailsFrom(out, categories), price: '', stock: 1, sku: `RK-${Date.now().toString(36).toUpperCase()}`,
          images: [{ url: URL.createObjectURL(photo), name: photo.name, file: photo }],
        })
      }
    } catch (err) { notify(err.message || 'Could not read the photo', 'err') }
    input.value = ''; setBusy(false)
  }
  return (
    <label className="btn btn-outline cursor-pointer"><Camera size={16} /> {busy ? 'Checking photo…' : 'Add by photo'}
      <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={pick} />
    </label>
  )
}
