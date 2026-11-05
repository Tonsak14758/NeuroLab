import { createContext, useContext } from 'react'

export const SettingsContext = createContext(null)

/** The user's settings and how to change them. Use inside <SettingsProvider>. */
export function useSettings() {
  const settings = useContext(SettingsContext)
  if (!settings) throw new Error('useSettings() must be used inside <SettingsProvider>')
  return settings
}
