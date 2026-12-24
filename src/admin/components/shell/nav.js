import { LayoutDashboard, Package, Tags, ShoppingBag, Star, Boxes, Image, Settings, CalendarCheck, Images, ReceiptText } from 'lucide-react'

export const NAV_GROUPS = [
  ['Overview', [['/admin/dashboard', 'Dashboard', LayoutDashboard]]],
  ['Catalogue', [['/admin/products', 'Products', Package], ['/admin/categories', 'Categories', Tags], ['/admin/stock', 'Purchases & Stock', ReceiptText], ['/admin/inventory', 'Inventory', Boxes]]],
  ['Sales', [['/admin/orders', 'Orders', ShoppingBag], ['/admin/bills', 'Bills', ReceiptText], ['/admin/bookings', 'Bookings', CalendarCheck], ['/admin/reviews', 'Reviews', Star]]],
  ['Store', [['/admin/cards', 'Card Samples', Images], ['/admin/banners', 'Banners', Image], ['/admin/settings', 'Settings', Settings]]],
]
export const NAV_ITEMS = NAV_GROUPS.flatMap(([, items]) => items)
