import { Link } from 'react-router-dom'
import { MapPin, Clock, User, Phone, Facebook, Instagram, Youtube } from 'lucide-react'
import { useSettings } from '../context/SettingsContext.jsx'

export default function Footer() {
  const { settings: s } = useSettings()
  const [first, ...rest] = s.shopName.split(' ')
  const socials = [[s.facebook, Facebook, 'Facebook'], [s.instagram, Instagram, 'Instagram'], [s.youtube, Youtube, 'YouTube']].filter(([url]) => url)
  return (
    <footer className="mt-16 bg-navy text-slate-300">
      <div className="container-x grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xl font-extrabold text-white">{first} <span className="text-accent">{rest.join(' ')}</span></p>
          <p className="mt-2 text-sm">Mobile accessories, smartphone repair, printing and digital services.</p>
          {socials.length > 0 && (
            <div className="mt-4 flex gap-3">
              {socials.map(([url, I, name]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={name} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><I size={16} /></a>)}
            </div>
          )}
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-white">Quick Links</h4>
          <ul className="space-y-2 text-sm">
            {[['/', 'Home'], ['/products', 'All Products'], ['/categories', 'Categories'], ['/services', 'Services'], ['/contact', 'Contact']].map(([to, l]) => (
              <li key={to}><Link className="inline-block py-1 hover:text-accent" to={to}>{l}</Link></li>))}
          </ul>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-white">Services</h4>
          <ul className="space-y-2 text-sm">
            <li>Mobile repair</li><li>Lamination & skins</li><li>Wedding card printing</li><li>Photo printing & framing</li><li>Online forms</li>
          </ul>
        </div>
        <div className="space-y-3 text-sm">
          <h4 className="font-semibold text-white">Visit Us</h4>
          <p className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0" />{s.address}</p>
          <p className="flex gap-2"><Clock size={16} className="shrink-0" />{s.hours}</p>
          <p className="flex gap-2"><User size={16} className="shrink-0" />{s.ownerName}</p>
          {s.phone && <p className="flex gap-2"><Phone size={16} className="shrink-0" /><a href={`tel:+91${s.phone}`} className="inline-block py-1 hover:text-accent">{s.phone}</a></p>}
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} {s.shopName}. All rights reserved.</div>
    </footer>
  )
}
