import { AnimatePresence, m } from 'framer-motion'
import { useToast } from '../context/ShopContext.jsx'
export default function Toast() {
  const { toast } = useToast()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 sm:bottom-6" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast && (
          <m.div key={toast.k} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="max-w-md rounded-full bg-navy px-5 py-2.5 text-center text-sm font-medium text-white shadow-lg" role="status">
            {toast.msg}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
