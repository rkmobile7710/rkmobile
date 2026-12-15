// Turns Supabase/Postgres errors into short messages a shop owner can act on.
export function friendlyError(e) {
  if (!e) return 'Something went wrong'
  const code = e.code || ''
  const msg = e.message || String(e)
  if (code === '23505') {
    if (/sku/i.test(msg)) return 'This SKU is already used by another product'
    if (/categories_name|categories_slug/i.test(msg)) return 'A category with this name already exists'
    if (/reviews_one_per_user/i.test(msg)) return 'You have already reviewed this product'
    return 'This record already exists'
  }
  if (code === '23503') return 'This item is still in use, so it cannot be deleted'
  if (code === '23514') return 'One of the values is not allowed. Please check the form'
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'You do not have permission to do this'
  if (code === 'PGRST301' || /jwt/i.test(msg)) return 'Your session expired. Please sign in again'
  if (code === 'P0001' || /^Insufficient stock|^Only \d|cart|no longer available|Cash on delivery|Stock cannot go below zero|Enter a (valid|complete|quantity)/i.test(msg)) return msg
  if (code === '22P02' && /uuid/i.test(msg)) return 'A product in your cart is invalid. Please remove it and try again'
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Network problem. Check your internet connection and try again'
  if (/Invalid login credentials/i.test(msg)) return 'Incorrect email or password'
  if (/already registered|already been registered/i.test(msg)) return 'An account with this email already exists'
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your email first (check your inbox)'
  if (/Password should be/i.test(msg)) return 'Password is too weak. Use at least 8 characters'
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again'
  return msg.length < 140 ? msg : 'Something went wrong. Please try again'
}
