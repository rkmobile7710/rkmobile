import { Smartphone, Phone, Headphones, Plug, Cable, Shield, Layers, Package, Wrench, Printer, Image, FileText, BookOpen } from 'lucide-react'
export const iconMap = { Smartphone, Phone, Headphones, Plug, Cable, Shield, Layers, Package, Wrench, Printer, Image, FileText, BookOpen }
export const getIcon = (name) => iconMap[name] || Package
