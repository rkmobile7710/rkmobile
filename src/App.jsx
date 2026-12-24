import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
const Products = lazy(() => import('./pages/Products.jsx'))
const ProductDetails = lazy(() => import('./pages/ProductDetails.jsx'))
const Categories = lazy(() => import('./pages/Categories.jsx'))
const Services = lazy(() => import('./pages/Services.jsx'))
const Contact = lazy(() => import('./pages/Contact.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Account = lazy(() => import('./pages/Account.jsx'))
const Checkout = lazy(() => import('./pages/Checkout.jsx'))
const OrderSuccess = lazy(() => import('./pages/OrderSuccess.jsx'))
const Orders = lazy(() => import('./pages/Orders.jsx'))
const OrderDetails = lazy(() => import('./pages/OrderDetails.jsx'))
const Wishlist = lazy(() => import('./pages/Wishlist.jsx'))
const Cards = lazy(() => import('./pages/Cards.jsx'))
const AdminCards = lazy(() => import('./admin/pages/Cards.jsx'))
const AdminBills = lazy(() => import('./admin/pages/Bills.jsx'))
const AdminStock = lazy(() => import('./admin/pages/Stock.jsx'))
const AdminLayout = lazy(() => import('./admin/layouts/AdminLayout.jsx'))
const AdminLogin = lazy(() => import('./admin/pages/Login.jsx'))
const Dashboard = lazy(() => import('./admin/pages/Dashboard.jsx'))
const AdminProducts = lazy(() => import('./admin/pages/Products.jsx'))
const AdminCategories = lazy(() => import('./admin/pages/Categories.jsx'))
const AdminOrders = lazy(() => import('./admin/pages/Orders.jsx'))
const AdminReviews = lazy(() => import('./admin/pages/Reviews.jsx'))
const AdminBookings = lazy(() => import('./admin/pages/Bookings.jsx'))
const AdminInventory = lazy(() => import('./admin/pages/Inventory.jsx'))
const AdminBanners = lazy(() => import('./admin/pages/Banners.jsx'))
const AdminSettings = lazy(() => import('./admin/pages/Settings.jsx'))
const AdminProfile = lazy(() => import('./admin/pages/Profile.jsx'))
import { Navigate } from 'react-router-dom'

export default function App() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading…</div>}>
    <Routes>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="bills" element={<AdminBills />} />
        <Route path="stock" element={<AdminStock />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="cards" element={<AdminCards />} />
        <Route path="banners" element={<AdminBanners />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/cards" element={<Cards />} />
        <Route path="/services" element={<Services />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Login mode="signup" />} />
        <Route path="/account" element={<Account />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order-success" element={<OrderSuccess />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetails />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
