import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import ImageBox from './ImageBox.jsx'
import Overlay from './Overlay.jsx'
import ProductBadges from './ProductBadges.jsx'
import WishButton from './WishButton.jsx'

const arrow = 'absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-navy shadow-md ring-1 ring-black/5 transition hover:scale-110 hover:text-brand active:scale-90 sm:h-10 sm:w-10'

// Full-screen viewer. Click the photo (or the zoom button) to zoom to 2x; while zoomed the photo scrolls/drags natively.
function Lightbox({ images, index, setIndex, name, onClose }) {
  const [zoomed, setZoomed] = useState(false)
  const stage = useRef(null)
  const n = images.length
  const go = useCallback((d) => { setZoomed(false); setIndex((i) => (i + d + n) % n) }, [n, setIndex])
  useEffect(() => {
    const h = (e) => { if (e.key === 'ArrowRight' && n > 1) go(1); if (e.key === 'ArrowLeft' && n > 1) go(-1) }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [go, n])
  useEffect(() => {          // centre the photo when zooming in
    const el = stage.current
    if (zoomed && el) { el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; el.scrollTop = (el.scrollHeight - el.clientHeight) / 2 }
  }, [zoomed, index])
  const cur = images[index]
  return (
    <Overlay onClose={onClose} className="!bg-black/90 sm:!p-0">
      <div role="dialog" aria-modal="true" aria-label={`${name} photos`} className="relative flex h-full w-full flex-col" data-testid="lightbox">
        <div className="flex items-center justify-between gap-3 p-3 text-white">
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-medium" aria-live="polite">{index + 1} / {n}</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? 'Zoom out' : 'Zoom in'} aria-pressed={zoomed} data-testid="lightbox-zoom" className="rounded-full bg-white/10 p-2.5 transition hover:bg-white/20 active:scale-90">{zoomed ? <ZoomOut size={20} /> : <ZoomIn size={20} />}</button>
            <button type="button" onClick={onClose} aria-label="Close photo viewer" autoFocus className="rounded-full bg-white/10 p-2.5 transition hover:bg-white/20 active:scale-90"><X size={20} /></button>
          </div>
        </div>
        <div className="relative min-h-0 flex-1">
          <div ref={stage} className={`absolute inset-0 ${zoomed ? 'overflow-auto' : 'flex items-center justify-center overflow-hidden'}`}
            onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
            <img src={cur.url} alt={`${name} — photo ${index + 1}`} onClick={() => setZoomed((z) => !z)} draggable={false}
              className={`select-none bg-white ${zoomed ? 'm-auto block max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain'} rounded-lg`}
              style={zoomed ? { width: 'max(200%, 1100px)', height: 'auto' } : undefined} />
          </div>
          {n > 1 && !zoomed && <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${arrow} left-3`}><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${arrow} right-3`}><ChevronRight size={20} /></button>
          </>}
        </div>
        {n > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto p-3 no-scrollbar">
            {images.map((im, i) => (
              <button key={im.id} type="button" onClick={() => { setZoomed(false); setIndex(i) }} aria-label={`Photo ${i + 1}`} aria-current={i === index}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition ${i === index ? 'border-accent' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                <img src={im.url} alt="" className="h-full w-full object-contain p-1" />
              </button>))}
          </div>
        )}
      </div>
    </Overlay>
  )
}

export default function ProductGallery({ product: p }) {
  const imgs = p.images
  const n = imgs.length
  const [i, setI] = useState(0)
  const [zoom, setZoom] = useState(null)         // {x, y} in % while a mouse hovers the photo
  const [box, setBox] = useState(false)
  const strip = useRef(null)
  const touch = useRef(null)
  useEffect(() => { setI(0); setBox(false) }, [p.id])
  const go = useCallback((d) => setI((x) => (x + d + n) % n), [n])

  // keep the selected thumbnail in view (scrolls only the thumbnail strip, never the page)
  useEffect(() => {
    const box = strip.current, el = box?.children[i]
    if (el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, top: el.offsetTop - (box.clientHeight - el.clientHeight) / 2, behavior: 'smooth' })
  }, [i])

  const move = (e) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }
  const onKey = (e) => { if (n > 1 && e.key === 'ArrowRight') { e.preventDefault(); go(1) } else if (n > 1 && e.key === 'ArrowLeft') { e.preventDefault(); go(-1) } }
  const cur = imgs[i]

  return (
    <div data-testid="gallery" className="lg:flex lg:flex-row-reverse lg:gap-4">
      <div className="group relative lg:min-w-0 lg:flex-1 overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-100" onKeyDown={onKey}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { if (touch.current == null || n < 2) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1) }}>
        {cur ? (
          <button type="button" onClick={() => setBox(true)} aria-label="Open photo full screen to zoom" data-testid="gallery-main"
            className="relative block aspect-square w-full cursor-zoom-in overflow-hidden" onPointerMove={move} onPointerLeave={() => setZoom(null)}>
            <img src={cur.url} alt={p.name} loading="eager" decoding="async" draggable={false}
              className="h-full w-full object-contain p-4 transition-transform duration-200 ease-out sm:p-6"
              style={zoom ? { transform: 'scale(2.1)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
          </button>
        ) : <ImageBox icon={p.icon} tone={p.tone} size={96} className="aspect-square" />}

        <ProductBadges product={p} max={3} className="pointer-events-none absolute left-3 top-3 flex-col items-start" />
        <WishButton id={p.id} name={p.name} size={20} className="absolute right-3 top-3 !h-10 !w-10" />
        {cur && <span className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-1 rounded-full bg-navy/70 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 sm:flex"><ZoomIn size={12} /> Click to zoom</span>}
        {n > 1 && <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous image" className={`${arrow} left-3`}><ChevronLeft size={20} /></button>
          <button type="button" onClick={() => go(1)} aria-label="Next image" className={`${arrow} right-3`}><ChevronRight size={20} /></button>
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-navy/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur" aria-live="polite">{i + 1} / {n}</span>
        </>}
      </div>

      {n > 1 && (
        /* mobile/tablet: a row under the photo. Large screens: a rail beside it, as tall as the photo and scrollable */
        <div className="mt-3 lg:relative lg:mt-0 lg:w-[5.5rem] lg:shrink-0">
          <div ref={strip} className="relative flex gap-2.5 overflow-x-auto p-1 no-scrollbar lg:absolute lg:inset-0 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto" role="group" aria-label="Product images">
            {imgs.map((im, k) => (
              <button key={im.id} type="button" onClick={() => setI(k)} aria-label={`Show image ${k + 1}`} aria-current={k === i} data-testid="gallery-thumb"
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition duration-200 sm:h-20 sm:w-20 ${k === i ? 'border-brand shadow-md' : 'border-slate-200 opacity-70 hover:border-slate-300 hover:opacity-100'}`}>
                <img src={im.url} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
              </button>))}
          </div>
        </div>
      )}
      {box && cur && <Lightbox images={imgs} index={i} setIndex={setI} name={p.name} onClose={() => setBox(false)} />}
    </div>
  )
}
