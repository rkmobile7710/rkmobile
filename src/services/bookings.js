import { supabase } from '../lib/supabase.js'

export const bookingRef = (id) => id.slice(0, 8).toUpperCase()

// Guests can create a booking but cannot read it back (RLS), so the id is generated here and used as the reference.
export async function createBooking({ userId, name, phone, service, device, details }) {
  const id = crypto.randomUUID()
  const { error } = await supabase.from('service_bookings').insert({
    id, user_id: userId || null, customer_name: name.trim(), customer_phone: phone,
    service_key: service.id, service_title: service.title,
    device_model: service.needsDevice ? (device || '').trim() || null : null, details: (details || '').trim() || null,
  })
  if (error) throw error
  return { id, ref: bookingRef(id) }
}

export async function fetchMyBookings(userId) {
  const { data, error } = await supabase.from('service_bookings').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20)
  if (error) throw error
  return data.map((r) => ({ id: r.id, ref: bookingRef(r.id), service: r.service_title, device: r.device_model || '', details: r.details || '', status: r.status, date: r.created_at }))
}
