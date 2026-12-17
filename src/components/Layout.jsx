import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'
import Toast from './Toast.jsx'
import CartDrawer from './CartDrawer.jsx'
import BackToTop from './BackToTop.jsx'
import { useSettings } from '../context/SettingsContext.jsx'

export default function Layout() {
  const { pathname } = useLocation()
  const { waLink } = useSettings()
  const wa = waLink('Hello RK MOBILE, I need some help.')
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Skip to main content</a>
      <Navbar />
      <main id="main" className="flex-1">
        <Suspense fallback={<div className="container-x py-10" aria-busy="true"><div className="h-8 w-56 animate-pulse rounded bg-slate-200" /><div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-56 animate-pulse rounded-xl bg-slate-200" />)}</div></div>}>
          <div key={pathname} className="page-in"><Outlet /></div>
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
      <Toast />
      <BackToTop />
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"
          className="wa-fab fixed bottom-4 right-4 z-30 rounded-full bg-green-600 p-3.5 text-white shadow-lg transition hover:scale-110 hover:bg-green-700">
          <MessageCircle />
        </a>
      )}
    </div>
  )
}
