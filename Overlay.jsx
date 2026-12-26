import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { focusables, trapTab } from '../lib/focusTrap.js'

// Dialog backdrop. It is rendered straight into <body> (a portal) so no animated or transformed parent can
// move it off-screen or hide it behind the header; it also stops the page behind from scrolling.
// Closing (Escape, a click outside, or a close button that uses the `close` function) plays a short fade/slide-out
// before `onClose` runs. `children` may be a function: <Overlay onClose={...}>{(close) => <div>…</div>}</Overlay>.
const EXIT_MS = 170
const open = []   // every Overlay on screen, oldest first: only the topmost one reacts to the keyboard
let pageOverflow = ''   // body overflow from before the first dialog opened
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Overlay({ onClose, children, className = '' }) {
  const [closing, setClosing] = useState(false)
  const timer = useRef(0)
  const root = useRef(null)
  const latest = useRef(onClose)
  latest.current = onClose
  const close = useCallback(() => {
    if (timer.current) return
    if (prefersReduced()) return latest.current()
    setClosing(true)
    timer.current = setTimeout(() => latest.current(), EXIT_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!open.length) pageOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement
    const me = root.current
    open.push(me)
    // keyboard users must land inside the dialog: keep focus a dialog already took, otherwise use [data-autofocus] or the dialog itself
    if (!me.contains(document.activeElement)) {
      const dlg = me.querySelector('[role="dialog"]')
      const target = me.querySelector('[data-autofocus]') || dlg || me
      if (!target.hasAttribute('tabindex') && !focusables(target).includes(target)) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }
    const h = (e) => {
      if (open[open.length - 1] !== me) return
      if (e.key === 'Escape') close()
      else trapTab(e, me)
    }
    window.addEventListener('keydown', h)
    return () => {
      window.removeEventListener('keydown', h)
      open.splice(open.indexOf(me), 1)
      // dialogs can close in any order (or together): unlock the page only when the last one is gone
      if (!open.length) document.body.style.overflow = pageOverflow
      // give focus back to the control that opened the dialog, unless another dialog or control has already taken it
      const now = document.activeElement
      if (opener && opener !== document.body && document.contains(opener) && (!now || now === document.body || me.contains(now))) opener.focus?.({ preventScroll: true })
    }
  }, [close])
  return createPortal(
    <div ref={root} data-closing={closing || undefined} className={`overlay-in fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4 ${className}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      {typeof children === 'function' ? children(close) : children}
    </div>, document.body)
}
