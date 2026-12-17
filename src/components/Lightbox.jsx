import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { trapTab } from '../lib/focusTrap.js'

// Full-screen photo viewer shared by the shop gallery and the customer review photos.
// images: [{ url, alt }]; index: which one is open (or -1 / null for closed); onIndex / onClose are controlled by the parent.
export default function Lightbox({ images, index, onIndex, onClose }) {
  const n = images.length
  const open = index !== null && index !== undefined && index >= 0 && index < n
  const [closing, setClosing] = useState(false)
  const closeBtn = useRef(null)
  const root = useRef(null)
  const touch = useRef(null)
  const step = useCallback((d) => onIndex((index + d + n) % n), [index, n, onIndex])
  const close = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return onClose()
    setClosing(true); setTimeout(() => { setClosing(false); onClose() }, 160)
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()
    return () => { document.body.style.overflow = prev; if (opener && opener.isConnected) opener.focus?.() }
  }, [open])
  useEffect(() => {
    if (!open) return
    const h = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && n > 1) step(1); else if (e.key === 'ArrowLeft' && n > 1) step(-1); else trapTab(e, root.current) }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [open, close, step, n])
  // warm the neighbours so next / previous feel instant
  useEffect(() => { if (open && n > 1) [1, -1].forEach((d) => { const i = new Image(); i.src = images[(index + d + n) % n].url }) }, [open, index, n, images])

  if (!open) return null
  const im = images[index]
  return createPortal(
    <div ref={root} data-closing={closing || undefined} className="overlay-in fixed inset-0 z-[75] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Photo viewer" data-testid="lightbox"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (touch.current === null || n < 2) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1) }}>
      <button ref={closeBtn} aria-label="Close photo viewer" onClick={close} className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20 active:scale-90"><X size={22} /></button>
      {n > 1 && <button aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-3 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20 active:scale-90"><ChevronLeft size={26} /></button>}
      <figure className="sheet-in flex max-h-full max-w-4xl flex-col items-center" key={im.url}>
        <img src={im.url} alt={im.alt} className="max-h-[78vh] max-w-full rounded-lg object-contain shadow-2xl" />
        <figcaption className="mt-3 text-center text-sm text-white/80">{im.alt}{n > 1 && <span className="ml-2 text-white/50">{index + 1} / {n}</span>}</figcaption>
      </figure>
      {n > 1 && <button aria-label="Next photo" onClick={() => step(1)} className="absolute right-3 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20 active:scale-90"><ChevronRight size={26} /></button>}
    </div>, document.body)
}
