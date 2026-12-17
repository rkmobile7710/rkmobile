// Pure helpers for the product-page reviews UI. Nothing here invents data: every number comes from the review rows
// or from the database's review_summary() figures that the page already loads.

export const STAR_ROWS = [5, 4, 3, 2, 1]

// counts: { 1: n, ... 5: n }. Returns one row per star with its share of `total` (0 when there are no reviews).
export function distributionRows(counts = {}, total = 0) {
  return STAR_ROWS.map((star) => {
    const count = Number(counts?.[star]) || 0
    return { star, count, pct: total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0 }
  })
}

export const countByStar = (reviews) => {
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of reviews) if (out[r.rating] !== undefined) out[r.rating]++
  return out
}

// A review "has photos" only when it really carries image paths.
export const hasPhotos = (r) => Array.isArray(r.imagePaths) && r.imagePaths.length > 0

export function filterReviews(reviews, { star = 0, photosOnly = false } = {}) {
  return reviews.filter((r) => (!star || r.rating === star) && (!photosOnly || hasPhotos(r)))
}

export function sortReviews(reviews, mode = 'newest') {
  const list = [...reviews]
  const time = (r) => new Date(r.date).getTime() || 0
  if (mode === 'highest') return list.sort((a, b) => b.rating - a.rating || time(b) - time(a))
  if (mode === 'lowest') return list.sort((a, b) => a.rating - b.rating || time(b) - time(a))
  return list.sort((a, b) => time(b) - time(a))
}

// Every customer photo, flattened, each remembering which review it came from. `urlOf(path)` builds the public URL.
export function collectPhotos(reviews, urlOf) {
  const out = []
  for (const r of reviews) (r.imagePaths || []).forEach((path, k) => out.push({ url: urlOf(path), alt: `Photo from ${r.name || 'a customer'}${(r.imagePaths.length > 1) ? ` (${k + 1} of ${r.imagePaths.length})` : ''}`, reviewId: r.id }))
  return out
}

// Initial for the avatar circle ("?" when the name is empty).
export const initialOf = (name) => (String(name || '').trim().charAt(0) || '?').toUpperCase()

// Long reviews are folded behind "Read more".
export const FOLD_AT = 220
export const needsFold = (text) => String(text || '').length > FOLD_AT
