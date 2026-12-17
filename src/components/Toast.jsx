import { AnimatePresence, m } from 'framer-motion'
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react'
import { useToast } from '../context/ShopContext.jsx'

const TONES = {
  success: { icon: CheckCircle2, ring: 'text-green-400', bar: 'bg-green-400' },
  info: { icon: Info, ring: 'text-sky-300', bar: 'bg-sky-300' },
  warning: { icon: AlertTriangle, ring: 'text-amber-300', bar: 'bg-amber-300' },
  error: { icon: XCircle, ring: 'text-red-400', bar: 'bg-red-400' },
}

// One toast at a time. This is the ONLY role="status" element on the page (screen readers announce it; tests read it).
export default function Toast() {
  const { toast, dismiss } = useToast()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4 sm:bottom-6" aria-atomic="true">
      <AnimatePresence>
        {toast && (() => {
          const t = TONES[toast.type] || TONES.info, Icon = t.icon
          return (
            <m.div key={toast.k} role="status" aria-live="polite" initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="pointer-events-auto relative flex max-w-md items-center gap-3 overflow-hidden rounded-2xl bg-navy py-3 pl-4 pr-2 text-sm font-medium text-white shadow-2xl ring-1 ring-white/10">
              <Icon size={20} className={`shrink-0 ${t.ring}`} aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words py-0.5">{toast.msg}</span>
              {toast.action && (
                <button type="button" data-testid="toast-action" onClick={() => { toast.action.onClick(); dismiss() }}
                  className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-accent transition hover:bg-white/20 active:scale-95">{toast.action.label}</button>
              )}
              <button type="button" onClick={dismiss} aria-label="Dismiss notification" className="shrink-0 rounded-full p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"><X size={15} /></button>
              <span aria-hidden="true" className={`toast-bar absolute inset-x-0 bottom-0 h-0.5 ${t.bar}`} style={{ animationDuration: `${toast.dur}ms` }} />
            </m.div>
          )
        })()}
      </AnimatePresence>
    </div>
  )
}
