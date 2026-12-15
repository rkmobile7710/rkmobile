import { supabase } from '../lib/supabase.js'
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_ORIGINAL_BYTES } from '../lib/constants.js'

// Client-side check for a friendly message. The bucket itself also enforces type and size (2 MB, jpg/png/webp).
export function validateImage(file) {
  if (!IMAGE_TYPES[file.type]) return 'Only JPG, PNG or WebP images are allowed'
  if (file.size > MAX_ORIGINAL_BYTES) return 'Image must be 10 MB or smaller'
  return null
}

const MAX_SIDE = 1600
const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob(res, type, q))

// Shrinks a photo in the browser (max 1600 px, WebP) so pages load fast and phone photos fit the 2 MB limit.
// Falls back to the original file if the browser cannot do it and the original is already small enough.
export async function prepareImage(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    let scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    for (let attempt = 0; attempt < 4; attempt++) {
      const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale))
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
      canvas.getContext('2d').drawImage(bmp, 0, 0, w, h)
      const blob = await toBlob(canvas, 'image/webp', 0.82 - attempt * 0.1)
      if (blob && blob.type === 'image/webp' && blob.size <= MAX_IMAGE_BYTES) { bmp.close?.(); return blob }
      scale *= 0.75
    }
    bmp.close?.()
  } catch { /* fall through */ }
  if (file.size <= MAX_IMAGE_BYTES) return file
  throw new Error('This image is too large. Please choose a smaller photo.')
}

export async function uploadImage(bucket, file, folder) {
  const problem = validateImage(file)
  if (problem) throw new Error(`${file.name}: ${problem}`)
  const body = await prepareImage(file)
  const path = `${folder}/${crypto.randomUUID()}.${IMAGE_TYPES[body.type]}`
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: body.type, cacheControl: '31536000', upsert: false })
  if (error) throw error
  return path
}

// Best effort: a failed cleanup must never fail the user's action.
export async function removeImages(bucket, paths) {
  const list = (paths || []).filter(Boolean)
  if (!list.length) return
  try { await supabase.storage.from(bucket).remove(list) } catch { /* ignore */ }
}
