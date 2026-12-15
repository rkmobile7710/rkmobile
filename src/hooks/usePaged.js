import { useState, useEffect } from 'react'

// Client-side paging for lists that are already in memory (admin tables, a customer's own orders).
// Pass `resetKey` (e.g. the search text) so a new search goes back to page 1.
export function usePaged(list, size = 20, resetKey = '') {
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [resetKey])
  const last = Math.max(1, Math.ceil(list.length / size))
  const p = Math.min(page, last)
  return { rows: list.slice((p - 1) * size, p * size), page: p, size, setPage: (n) => { setPage(n); window.scrollTo({ top: 0 }) }, total: list.length }
}
