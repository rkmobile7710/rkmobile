import { FileText } from 'lucide-react'

export default function CardPreview({ card, label }) {
  const box = 'aspect-[3/4] w-full bg-slate-50'
  if (!card.isPdf) return <img src={card.url} alt={label} loading="lazy" className={`${box} object-contain`} />
  return <span className={`${box} flex flex-col items-center justify-center gap-2 text-brand`}><FileText size={48} /><span className="text-sm font-semibold">Open PDF</span></span>
}
