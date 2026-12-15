import { createContext, useContext, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchSettings } from '../services/catalog.js'
import { DEFAULT_SETTINGS, buildWhatsappUrl } from '../lib/utils.js'

const Ctx = createContext({ settings: DEFAULT_SETTINGS, waLink: () => null, hasWhatsapp: false })
export const useSettings = () => useContext(Ctx)

// Shop name, contact details, WhatsApp number etc. come from the shop_settings table (editable in /admin/settings).
export function SettingsProvider({ children }) {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: fetchSettings, staleTime: 60_000 })
  const value = useMemo(() => {
    const settings = { ...DEFAULT_SETTINGS, ...(data || {}) }
    return { settings, hasWhatsapp: !!settings.whatsapp, waLink: (text) => buildWhatsappUrl(settings.whatsapp, text) }
  }, [data])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
