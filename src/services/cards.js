import { supabase } from '../lib/supabase.js'
import { uploadImage, removeImages } from './storage.js'

const BUCKET = 'card-samples'
const check = ({ data, error }) => { if (error) throw error; return data }

export const cardLabel = (n) => `Card #${String(n).padStart(3, '0')}`

export async function loadCards({ onlyVisible = false } = {}) {
  let q = supabase.from('card_samples').select('*').order('card_no')
  if (onlyVisible) q = q.eq('is_visible', true)
  return check(await q).map((r) => ({ ...r, url: supabase.storage.from(BUCKET).getPublicUrl(r.image_path).data.publicUrl }))
}

export async function addCard(file) {
  const path = await uploadImage(BUCKET, file, 'uploads')
  try { check(await supabase.from('card_samples').insert({ image_path: path })) }
  catch (e) { await removeImages(BUCKET, [path]); throw e }
}

export const setCardVisible = async (id, v) => check(await supabase.from('card_samples').update({ is_visible: v }).eq('id', id).select('id').single())

export async function deleteCard(c) {
  check(await supabase.from('card_samples').delete().eq('id', c.id).select('id').single())
  await removeImages(BUCKET, [c.image_path])
}
