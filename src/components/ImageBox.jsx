import { useEffect, useState } from 'react'
import { getIcon } from '../lib/icons.js'
// Shows the real photo when `src` exists (lazy loaded); otherwise (or if it fails to load) a neutral gradient + icon placeholder.
// fit="contain" shows the whole product on white (no cropping, same box for every ratio); the default "cover" fills the box.
export default function ImageBox({ src, alt = '', icon, tone = 'from-slate-500 to-slate-800', className = '', size = 48, eager = false, fit = 'cover' }) {
  const Icon = getIcon(icon)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setLoaded(false); setFailed(false) }, [src])
  const photo = !!src && !failed
  const contain = photo && fit === 'contain'
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${contain ? 'bg-white' : `bg-gradient-to-br ${tone}`} ${className}`}>
      {photo ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full ${contain ? 'object-contain p-2' : 'object-cover'} transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
      ) : (
        <>
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
          <Icon size={size} className="relative text-white/90" strokeWidth={1.5} aria-hidden="true" />
        </>
      )}
    </div>
  )
}
