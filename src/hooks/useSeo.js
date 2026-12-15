import { useEffect } from 'react'
import { useSettings } from '../context/SettingsContext.jsx'

const head = () => document.head
function setTag(selector, create, value) {
  let el = head().querySelector(selector)
  if (value == null || value === '') { el?.remove(); return }
  if (!el) { el = document.createElement(create.tag); Object.entries(create.attrs).forEach(([k, v]) => el.setAttribute(k, v)); head().appendChild(el) }
  el.setAttribute(create.valueAttr, value)
}
const meta = (name, value) => setTag(`meta[name="${name}"]`, { tag: 'meta', attrs: { name }, valueAttr: 'content' }, value)
const prop = (property, value) => setTag(`meta[property="${property}"]`, { tag: 'meta', attrs: { property }, valueAttr: 'content' }, value)

// Sets the title, description, canonical link, Open Graph / Twitter tags, robots and JSON-LD for the current page.
// `noindex` is used for private pages (cart, checkout, account, orders, wishlist) and 404.
export function useSeo({ title, description, image, type = 'website', noindex = false, jsonLd, path } = {}) {
  const { settings } = useSettings()
  const ldText = jsonLd ? JSON.stringify(jsonLd) : ''
  useEffect(() => {
    const name = settings.shopName
    const full = title ? `${title} | ${name}` : `${name} | Mobile Accessories, Repair & Digital Services in Ghazipur`
    const desc = description || `${name}, ${settings.address}. Mobile phones, accessories, repair, printing and digital services.`
    const origin = window.location.origin
    const url = origin + (path ?? window.location.pathname)
    document.title = full
    meta('description', desc)
    meta('robots', noindex ? 'noindex, nofollow' : 'index, follow')
    setTag('link[rel="canonical"]', { tag: 'link', attrs: { rel: 'canonical' }, valueAttr: 'href' }, noindex ? null : url)
    prop('og:title', full); prop('og:description', desc); prop('og:type', type); prop('og:url', url); prop('og:site_name', name)
    prop('og:image', image || `${origin}/og-default.png`); prop('og:locale', 'en_IN')
    meta('twitter:card', 'summary_large_image'); meta('twitter:title', full); meta('twitter:description', desc); meta('twitter:image', image || `${origin}/og-default.png`)
    let ld = document.getElementById('ld-page')
    if (ldText) {
      if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld-page'; head().appendChild(ld) }
      ld.textContent = ldText
    } else ld?.remove()
  }, [title, description, image, type, noindex, ldText, path, settings.shopName, settings.address])
}
