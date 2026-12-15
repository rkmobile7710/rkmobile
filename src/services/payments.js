// Payment methods live here so a payment gateway can be added WITHOUT touching the checkout page.
//
// To add an online gateway later (Razorpay / PhonePe / Stripe …):
//   1. Set `enabled: () => true` on the `online` entry below and implement `start()`.
//   2. In Postgres, add 'online' to the allowed list inside place_order() (it is refused today) and
//      keep payment_status = 'unpaid' until the gateway's webhook (an Edge Function using the service role,
//      never the browser) marks the order 'paid' and stores the gateway id in orders.payment_reference.
//   3. Nothing else changes: orders already have payment_method, payment_status and payment_reference columns.
import { orderMessage } from '../lib/whatsapp.js'

export const PAYMENT_METHODS = [
  { id: 'cod', label: 'Cash on Delivery', help: 'Pay in cash when the order is delivered.', needsAddress: true,
    enabled: (settings) => settings.codEnabled, disabledReason: 'Cash on delivery is not available right now.' },
  { id: 'shop_pickup', label: 'Shop Pickup', help: 'Collect from the shop and pay there. No address needed.', needsAddress: false,
    enabled: () => true },
  { id: 'whatsapp', label: 'WhatsApp Order Confirmation', help: 'We confirm the details with you on WhatsApp before dispatch.', needsAddress: true,
    enabled: (settings) => !!settings.whatsapp, disabledReason: 'WhatsApp is not set up by the shop yet.' },
  // Reserved. Hidden from checkout while enabled() is false.
  { id: 'online', label: 'Pay Online (UPI / Card)', help: 'Coming soon.', needsAddress: true, enabled: () => false, disabledReason: 'Coming soon.', provider: null },
]

export const availableMethods = (settings) => PAYMENT_METHODS.filter((m) => m.id !== 'online' || m.enabled(settings))
export const getMethod = (id) => PAYMENT_METHODS.find((m) => m.id === id)

// What should the customer see/do right after the order is saved?
//   { kind: 'whatsapp', url }  -> offer the pre-filled WhatsApp message (primary action)
//   { kind: 'none' }           -> nothing more to do
//   (future) { kind: 'redirect', url } -> hand over to the gateway's payment page
export function nextStepAfterOrder(methodId, order, { shopName, waLink }) {
  const url = waLink(orderMessage(shopName, order, { confirm: methodId === 'whatsapp' }))
  if (methodId === 'whatsapp' && url) return { kind: 'whatsapp', url }
  return { kind: 'none', whatsappUrl: url }
}
