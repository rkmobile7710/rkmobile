import { useState } from 'react'
import ServiceCard from '../components/ServiceCard.jsx'
import BookingModal from '../components/BookingModal.jsx'
import { services } from '../data/content.js'
import { useSeo } from '../hooks/useSeo.js'

export default function Services() {
  useSeo({ title: 'Services', description: 'Mobile repair, software and unlocking, printing and photocopy, online forms and other digital services at RK MOBILE, Ghazipur.' })
  const [booking, setBooking] = useState(null)
  return (
    <div className="container-x py-6">
      <h1 className="h1">Our Services</h1>
      <p className="mt-1 text-slate-600">Repair, printing and digital services at RK MOBILE, Ghazipur.</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => <ServiceCard key={s.id} service={s} onBook={setBooking} />)}
      </div>
      {booking && <BookingModal service={booking} onClose={() => setBooking(null)} />}
    </div>
  )
}
