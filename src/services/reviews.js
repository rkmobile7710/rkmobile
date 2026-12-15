import { supabase } from '../lib/supabase.js'
import { BUCKETS, UUID_RE } from '../lib/constants.js'
import { uploadImage, removeImages } from './storage.js'

// Exact numbers for the product page (approved reviews only), independent of how many reviews are listed.
export async function fetchReviewSummary(productId) {
  if (!UUID_RE.test(productId)) return { total: 0, average: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }
  const { data, error } = await supabase.rpc('review_summary', { p_product: productId })
  if (error) throw error
  return { total: data.total, average: Number(data.average), distribution: data.distribution }
}

// The customer's own review of this product (RLS only lets them see their own, including a hidden one).
export async function fetchMyReview(userId, productId) {
  const { data, error } = await supabase.from('reviews').select('id, rating, comment, status, is_verified, image_paths, created_at')
    .eq('user_id', userId).eq('product_id', productId).maybeSingle()
  if (error) throw error
  return data
}

// "Verified purchase" is decided by the database trigger (a DELIVERED order containing the product).
// This check only tells the customer, before they write, whether their review will carry the badge.
export async function fetchVerifiedEligibility(userId, productId) {
  const { data, error } = await supabase.from('orders').select('id, order_items!inner(product_id)')
    .eq('user_id', userId).eq('status', 'delivered').eq('order_items.product_id', productId).limit(1)
  if (error) throw error
  return data.length > 0
}

export async function submitReview({ userId, productId, rating, comment, files }) {
  const uploaded = []
  try {
    for (const f of files) uploaded.push(await uploadImage(BUCKETS.review, f, userId))     // review-images/<user-id>/<uuid>.jpg
    const { error } = await supabase.from('reviews').insert({
      product_id: productId, user_id: userId, rating, comment: comment.trim() || null, image_paths: uploaded,
    })     // name, verified flag and status are decided by the database, not by this payload
    if (error) throw error
  } catch (e) { await removeImages(BUCKETS.review, uploaded); throw e }
}

export async function deleteMyReview(review) {
  const { error } = await supabase.from('reviews').delete().eq('id', review.id)
  if (error) throw error
  await removeImages(BUCKETS.review, review.image_paths)
}
