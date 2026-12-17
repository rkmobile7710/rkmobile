// Static marketing content (not database records): the six offline services and the "why us" blurbs.
const T = {
  blue: 'from-blue-500 to-indigo-700', amber: 'from-amber-400 to-orange-600', teal: 'from-teal-400 to-cyan-700',
  rose: 'from-rose-400 to-pink-700', green: 'from-emerald-400 to-green-700', violet: 'from-violet-500 to-purple-800',
}

export const services = [
  { id: 'repair', group: 'mobile', title: 'Mobile Hardware Repairing', icon: 'Wrench', tone: T.blue,
    description: 'Screen and battery replacement, charging connector repair, IC reballing and FRP services.',
    details: ['Screen replacement', 'Battery replacement', 'Charging connector repair', 'IC reballing', 'FRP services'], needsDevice: true },
  { id: 'lamination', group: 'mobile', title: 'Machine Mobile Lamination', icon: 'Layers', tone: T.teal,
    description: 'Machine-applied lamination for a bubble-free, long-lasting finish.',
    details: ['Bubble-free finish', 'Back skins available', 'Quick service'], needsDevice: true },
  { id: 'accessories', group: 'mobile', title: 'Mobile Accessories', icon: 'Package', tone: T.amber,
    description: 'Chargers, cables, earbuds, neckbands, covers and more, with help choosing the right one.',
    details: ['Chargers & cables', 'Earbuds & neckbands', 'Covers & glass'], needsDevice: true },
  { id: 'wedding-cards', group: 'print', title: 'Wedding Card Printing', icon: 'BookOpen', tone: T.rose,
    description: 'Wedding card printing in custom designs and quantities.',
    details: ['Custom design', 'Bulk quantities', 'Proof before print'], needsDevice: false },
  { id: 'photo', group: 'print', title: 'Photo Printing & Framing', icon: 'Image', tone: T.violet,
    description: 'Passport-size photos, photo printing and framing.',
    details: ['Passport-size photos', 'Photo printing', 'Framing'], needsDevice: false },
  { id: 'forms', group: 'digital', title: 'Online Form Services', icon: 'FileText', tone: T.green,
    description: 'Help with government and private online forms.',
    details: ['Government forms', 'Private forms', 'Document upload help'], needsDevice: false },
]

// Filter chips on the Services page.
export const serviceGroups = [['all', 'All services'], ['mobile', 'Mobile'], ['print', 'Printing'], ['digital', 'Digital']]

export const whyUs = [
  { icon: 'Wrench', title: 'Skilled Repair', text: 'Hardware and software repair done in-store.' },
  { icon: 'Package', title: 'One-Stop Shop', text: 'Accessories, printing and online forms together.' },
  { icon: 'Shield', title: 'Local & Trusted', text: 'Visit us in Revtipur Dumderwa, Ghazipur.' },
  { icon: 'Phone', title: 'Easy Contact', text: 'Call or WhatsApp us for quick answers.' },
]
