import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react'

// Real photos only (uploaded category / product images); the parent hides the section when there are too few.
export default function Gallery({ images }) {
  const [open, setOpen] = useState(-1)
  const n = images.length
  const step = useCallback((d) => setOpen((o) => (o + d + n) % n), [n])
  useEffect(() => {
    if (open < 0) return
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    const h = (e) => { if (e.key === 'Escape') setOpen(-1); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1) }
    window.addEventListener('keydown', h)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', h) }
  }, [open, step])
  const span = ['sm:col-span-2 sm:row-span-2', '', '', '', 'sm:col-span-2', '', '']
  return (
    <>
      <div className="grid auto-rows-[7rem] grid-cols-2 gap-3 sm:auto-rows-[9rem] sm:grid-cols-4">
        {images.map((im, k) => (
          <button key={im.url} onClick={() => setOpen(k)} aria-label={`View photo: ${im.alt}`} className={`group relative overflow-hidden rounded-xl bg-slate-200 shadow-card ${span[k] || ''}`}>
            <img src={im.url} alt={im.alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
            <span className="absolute inset-0 flex items-center justify-center bg-navy/0 text-white opacity-0 transition group-hover:bg-navy/40 group-hover:opacity-100"><ZoomIn size={24} /></span>
          </button>
        ))}
      </div>
      {open >= 0 && createPortal(
        <div className="overlay-in fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Photo viewer" onMouseDown={(e) => e.target === e.currentTarget && setOpen(-1)}>
          <button aria-label="Close" onClick={() => setOpen(-1)} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"><X size={22} /></button>
          {n > 1 && <button aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"><ChevronLeft size={26} /></button>}
          <figure className="max-h-full max-w-4xl"><img src={images[open].url} alt={images[open].alt} className="max-h-[80vh] rounded-lg object-contain" /><figcaption className="mt-2 text-center text-sm text-white/80">{images[open].alt}</figcaption></figure>
          {n > 1 && <button aria-label="Next photo" onClick={() => step(1)} className="absolute right-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"><ChevronRight size={26} /></button>}
        </div>, document.body)}
    </>
  )
}
