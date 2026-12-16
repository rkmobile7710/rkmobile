// Tiny localStorage list helpers for "recent searches" and "recently viewed". Storage can be missing or blocked
// (private mode, quota), so every call is wrapped and falls back to an empty list instead of throwing.
export const KEYS = { searches: 'rk-recent-searches', viewed: 'rk-recently-viewed' }
export const LIMITS = { searches: 8, viewed: 12 }

const store = (s) => { try { return s || globalThis.localStorage || null } catch { return null } }

export function loadList(key, max, storage) {
  try {
    const raw = JSON.parse(store(storage)?.getItem(key) || '[]')
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string' && x).slice(0, max) : []
  } catch { return [] }
}
function saveList(key, list, storage) { try { store(storage)?.setItem(key, JSON.stringify(list)) } catch { /* ignore */ } return list }

// Newest first, no duplicates (searches compare ignoring case).
export function pushRecent(key, value, max, storage) {
  const v = String(value ?? '').trim()
  if (!v) return loadList(key, max, storage)
  const rest = loadList(key, max, storage).filter((x) => x.toLowerCase() !== v.toLowerCase())
  return saveList(key, [v, ...rest].slice(0, max), storage)
}
export const removeRecent = (key, value, max, storage) => saveList(key, loadList(key, max, storage).filter((x) => x !== value), storage)
export function clearRecent(key, storage) { try { store(storage)?.removeItem(key) } catch { /* ignore */ } return [] }

export const recentSearches = {
  load: (st) => loadList(KEYS.searches, LIMITS.searches, st),
  push: (v, st) => pushRecent(KEYS.searches, v, LIMITS.searches, st),
  remove: (v, st) => removeRecent(KEYS.searches, v, LIMITS.searches, st),
  clear: (st) => clearRecent(KEYS.searches, st),
}
export const recentlyViewed = {
  load: (st) => loadList(KEYS.viewed, LIMITS.viewed, st),
  push: (id, st) => pushRecent(KEYS.viewed, id, LIMITS.viewed, st),
  clear: (st) => clearRecent(KEYS.viewed, st),
}
