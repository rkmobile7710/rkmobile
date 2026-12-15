import { buildSitemap, safeOrigin } from './_lib/seo.js'
import { configured, rest } from './_lib/supabase.js'

export default async function handler(req, res) {
  const origin = safeOrigin(req.headers['x-forwarded-host'] || req.headers.host, req.headers['x-forwarded-proto'])
  let categories = [], products = []
  if (configured()) {
    try {
      [categories, products] = await Promise.all([
        rest('categories?select=slug&is_visible=eq.true&order=sort_order'),
        rest('products?select=id,updated_at&is_published=eq.true&order=created_at.desc&limit=5000'),
      ])
    } catch { /* serve the static pages only */ }
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(buildSitemap({ origin, categories, products }))
}
