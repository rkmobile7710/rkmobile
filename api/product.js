import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { injectProductMeta, safeOrigin, UUID_RE } from './_lib/seo.js'
import { configured, rest, storageUrl } from './_lib/supabase.js'

// /products/:id is rewritten here (vercel.json). It returns the normal app (index.html) with product-specific
// title / description / Open Graph tags filled in. Any problem falls back to the untouched index.html,
// so the page always works.
async function indexHtml(req) {
  try { return await readFile(join(process.cwd(), 'dist', 'index.html'), 'utf8') } catch { /* try over HTTP */ }
  const origin = safeOrigin(req.headers['x-forwarded-host'] || req.headers.host, req.headers['x-forwarded-proto'])
  const r = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(4000) })
  return r.text()
}

export default async function handler(req, res) {
  const id = String(req.query.id || '')
  let html = await indexHtml(req)
  try {
    if (UUID_RE.test(id) && configured()) {
      const [p] = await rest(`products?select=id,name,description,product_images(storage_path,sort_order)&id=eq.${id}&is_published=eq.true&limit=1`)
      if (p) {
        const first = [...(p.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]
        const [s] = await rest('shop_settings?select=shop_name&limit=1').catch(() => [])
        const origin = safeOrigin(req.headers['x-forwarded-host'] || req.headers.host, req.headers['x-forwarded-proto'])
        html = injectProductMeta(html, { id: p.id, name: p.name, description: p.description, image: first ? storageUrl('product-images', first.storage_path) : null }, origin, s?.shop_name || 'RK MOBILE')
      }
    }
  } catch { /* keep generic html */ }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600')
  res.status(200).send(html)
}
