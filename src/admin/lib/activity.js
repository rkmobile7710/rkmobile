// Recent admin activity. The database has no audit log, so this records the successful actions made from THIS browser only.
// Stored per admin account. Entries hold short descriptions (order numbers, product names), never customer details.
const MAX = 20
const keyFor = (userId) => `rk-admin-activity:${userId}`

export function readActivity(userId) {
  try {
    const list = JSON.parse(localStorage.getItem(keyFor(userId)) || '[]')
    return Array.isArray(list) ? list.filter((e) => e && typeof e.text === 'string' && typeof e.at === 'number').slice(0, MAX) : []
  } catch { return [] }
}

export function addActivity(userId, list, text, at = Date.now()) {
  const next = [{ text, at }, ...list].slice(0, MAX)
  try { localStorage.setItem(keyFor(userId), JSON.stringify(next)) } catch { /* private mode / full storage: keep it in memory */ }
  return next
}

export function timeAgo(at, now = Date.now()) {
  const m = Math.floor((now - at) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.floor(m / 60)} h ago`
  return `${Math.floor(m / 1440)} d ago`
}
