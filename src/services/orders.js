import { supabase } from '../lib/supabase.js'
import { UUID_RE } from '../lib/constants.js'
import { mapOrder } from './mappers.js'

// Orders are created ONLY by the place_order() database function: the browser sends product ids and quantities,
// the database reads the prices, checks stock and computes the totals.
export async function placeOrder({ items, name, phone, method, address, city, state, pincode, notes }) {
  const { data, error } = await supabase.rpc('place_order', {
    p_items: items, p_name: name, p_phone: phone, p_payment_method: method,
    p_address: address || null, p_city: city || null, p_state: state || null, p_pincode: pincode || null, p_notes: notes || null,
  })
  if (error) throw error
  return { id: data.order_id, number: data.order_number, total: Number(data.total), subtotal: Number(data.subtotal), discount: Number(data.discount), method: data.payment_method }
}

// Always filtered by user_id: an admin who opens "My orders" must not see every customer's orders.
export async function fetchMyOrders(userId) {
  const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('user_id', userId).order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return data.map(mapOrder)
}

export async function fetchMyOrder(userId, id) {
  if (!UUID_RE.test(id)) return null
  const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('user_id', userId).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? mapOrder(data) : null
}
