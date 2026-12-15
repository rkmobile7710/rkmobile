import { getIcon } from '../lib/icons.js'
// Shows the real photo when `src` exists (lazy loaded); otherwise a neutral gradient + icon placeholder.
export default function ImageBox({ src, alt = '', icon, tone = 'from-slate-500 to-slate-800', className = '', size = 48, eager = false }) {
  const Icon = getIcon(icon)
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${tone} ${className}`}>
      {src ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
          <Icon size={size} className="relative text-white/90" strokeWidth={1.5} aria-hidden="true" />
        </>
      )}
    </div>
  )
}
