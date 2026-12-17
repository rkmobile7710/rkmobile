import { useEffect, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowUp } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'

// Appears after the visitor has scrolled a screen or so. Sits above the WhatsApp button when there is one.
export default function BackToTop() {
  const [show, setShow] = useState(false)
  const reduce = useReducedMotion()
  const { hasWhatsapp } = useSettings()
  useEffect(() => {
    const h = () => setShow(window.scrollY > 600)
    h(); window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])
  return (
    <AnimatePresence>
      {show && (
        <m.button key="btt" type="button" data-testid="back-to-top" aria-label="Back to top" title="Back to top"
          initial={{ opacity: 0, y: 16, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.8 }} transition={{ duration: 0.2 }}
          onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
          className={`${hasWhatsapp ? 'btt bottom-[4.75rem]' : 'btt btt-solo bottom-4'} fixed right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-navy text-white shadow-lg ring-1 ring-white/10 transition-colors hover:bg-brand active:scale-90`}>
          <ArrowUp size={20} />
        </m.button>
      )}
    </AnimatePresence>
  )
}
