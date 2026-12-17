// Keyboard helpers shared by every dialog and drawer: find the controls inside a container, and keep Tab / Shift+Tab inside it.
const SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function focusables(root) {
  return [...root.querySelectorAll(SELECTOR)].filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
}

// Call from a keydown handler. Does nothing for other keys, or when a more specific handler already dealt with the key.
export function trapTab(e, root) {
  if (e.key !== 'Tab' || e.defaultPrevented || !root) return
  const list = focusables(root)
  if (!list.length) { e.preventDefault(); root.focus?.(); return }
  const first = list[0], last = list[list.length - 1], at = document.activeElement
  if (e.shiftKey && (at === first || at === root || !root.contains(at))) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && (at === last || !root.contains(at))) { e.preventDefault(); first.focus() }
}
