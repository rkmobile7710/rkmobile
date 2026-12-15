// Pure helpers used by the Vercel functions (unit tested in tests/seo.test.mjs).

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const escapeXml = escapeHtml

// Only plain http(s) origins are trusted for absolute links.
export const safeOrigin = (host, proto = 'https') => (/^[a-z0-9.-]+(:\d+)?$/i.test(host || '') ? `${proto === 'http' ? 'http' : 'https'}://${host}` : '')

const clip = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' }

// Replaces the generic title / description / Open Graph tags in index.html with this product's data,
// so link previews (WhatsApp, Facebook) and crawlers see the right product without running JavaScript.
export function injectProductMeta(html, product, origin, shopName = 'RK MOBILE') {
  const title = `${product.name} | ${shopName}`
  const desc = clip(product.description || `${product.name} available at ${shopName}.`, 155)
  const url = `${origin}/products/${product.id}`
  const tags = [
    `<meta name="description" content="${escapeHtml(desc)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="product" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(desc)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(shopName)}" />`,
    product.image ? `<meta property="og:image" content="${escapeHtml(product.image)}" />` : `<meta property="og:image" content="${escapeHtml(origin)}/og-default.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(desc)}" />`,
  ].join('\n    ')
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(/\s*<meta (?:name|property)="(?:description|og:[a-z:_]+|twitter:[a-z:_]+)"[^>]*>/gi, '')
    .replace(/\s*<link rel="canonical"[^>]*>/gi, '')
    .replace('</head>', `    ${tags}\n  </head>`)
}

const STATIC_PAGES = [['/', '1.0', 'daily'], ['/products', '0.9', 'daily'], ['/categories', '0.7', 'weekly'], ['/services', '0.7', 'monthly'], ['/contact', '0.6', 'monthly']]

export function buildSitemap({ origin, categories = [], products = [] }) {
  const url = (loc, lastmod, pr, freq) => `  <url><loc>${escapeXml(origin + loc)}</loc>${lastmod ? `<lastmod>${escapeXml(String(lastmod).slice(0, 10))}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${pr}</priority></url>`
  const rows = [
    ...STATIC_PAGES.map(([p, pr, f]) => url(p, null, pr, f)),
    ...categories.filter((c) => /^[a-z0-9-]+$/.test(c.slug || '')).map((c) => url(`/products?category=${c.slug}`, null, '0.8', 'weekly')),
    ...products.filter((p) => UUID_RE.test(p.id || '')).map((p) => url(`/products/${p.id}`, p.updated_at, '0.8', 'weekly')),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`
}

export const buildRobots = (origin) => `User-agent: *
Allow: /
Disallow: /admin
Disallow: /cart
Disallow: /checkout
Disallow: /account
Disallow: /orders
Disallow: /order-success
Disallow: /wishlist
Disallow: /login
Disallow: /signup

Sitemap: ${origin}/sitemap.xml
`
