// One shared page-scroll lock. Menus, drawers and dialogs can close in any order:
// the page unlocks only when the last one has released it.
let count = 0, before = ''
export function lockScroll() {
  if (count++ === 0) { before = document.body.style.overflow; document.body.style.overflow = 'hidden' }
  let done = false
  return () => { if (done) return; done = true; if (--count === 0) document.body.style.overflow = before }
}
