import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Dialog backdrop. It is rendered straight into <body> (a portal) so no animated or transformed parent can
// move it off-screen or hide it behind the header; it also stops the page behind from scrolling.
export default function Overlay({ onClose, children, className = '' }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', h) }
  }, [onClose])
  return createPortal(
    <div className={`overlay-in fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4 ${className}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>, document.body)
}
