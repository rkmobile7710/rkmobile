// Pre-filled WhatsApp messages. The shop's number comes from shop_settings (see SettingsContext.waLink).
import { formatPrice } from './utils.js'
import { PAYMENT_LABEL } from './constants.js'

const lines = (...parts) => parts.flat().filter((x) => x !== null && x !== undefined && x !== false && x !== '').join('\n')

export const productEnquiryMessage = (shop, p) =>
  lines(`Hello ${shop}, I want to enquire about this product:`, `${p.name}${p.sku ? ` (SKU: ${p.sku})` : ''}`, `Price: ${formatPrice(p.price)}`, 'Is it available?')

// `order` = { number, name, phone, paymentMethod, address?, city?, state?, pincode?, notes?, items:[{name, qty, price}], subtotal, discount, total }
export function orderMessage(shop, order, { confirm = false } = {}) {
  const addr = [order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')
  return lines(
    confirm ? `Hello ${shop}, I want to CONFIRM my order.` : `Hello ${shop}, I placed an order.`,
    `Order ID: ${order.number}`,
    '',
    'Items:',
    order.items.map((i, n) => `${n + 1}. ${i.name} x ${i.qty} = ${formatPrice(i.price * i.qty)}`),
    '',
    order.discount > 0 && `Discount: -${formatPrice(order.discount)}`,
    `Total: ${formatPrice(order.total)}`,
    `Payment: ${PAYMENT_LABEL[order.paymentMethod] || order.paymentMethod}`,
    '',
    `Name: ${order.name}`, `Mobile: ${order.phone}`,
    order.paymentMethod === 'shop_pickup' ? 'Delivery: I will pick up from the shop' : addr && `Address: ${addr}`,
    order.notes && `Note: ${order.notes}`,
  )
}

// Customer asking about an order that already exists.
export const orderEnquiryMessage = (shop, o) =>
  lines(`Hello ${shop}, I have a question about my order.`, `Order ID: ${o.number}`, `Status: ${o.status}`, `Total: ${formatPrice(o.total)}`)

// `b` = { ref, service, name, phone, device?, details? }
export const bookingMessage = (shop, b) =>
  lines(`Hello ${shop}, I want to book a service.`, b.ref && `Booking ref: ${b.ref}`, `Service: ${b.service}`, `Name: ${b.name}`, `Mobile: ${b.phone}`,
    b.device && `Device: ${b.device}`, b.details && `Details: ${b.details}`)

// Shop owner replying to a customer (admin pages). Number is the customer's 10-digit mobile.
export const customerWaUrl = (phone10, text = '') => (/^[6-9]\d{9}$/.test(phone10 || '') ? `https://wa.me/91${phone10}?text=${encodeURIComponent(text)}` : null)
