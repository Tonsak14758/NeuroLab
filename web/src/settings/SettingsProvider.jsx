import { useCallback, useEffect, useMemo, useState } from 'react'
import i18n from '../i18n/index.js'
import { SettingsContext } from './context.js'
import { applySlotChange, loadSettings, saveSettings } from './storage.js'

export default function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings)

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  // The language goes straight to i18next (not through an effect), so a caller
  // can wrap the change in flushSync and see the new text on the page at once.
  const update = useCallback((next) => {
    if (next.language !== i18n.language) i18n.changeLanguage(next.language)
    setSettings(next)
  }, [])

  const setLanguage = useCallback(
    (code) => {
      if (settings.languageSlots.includes(code)) update({ ...settings, language: code })
    },
    [settings, update],
  )

  const setLanguageSlot = useCallback(
    (index, code) => update({ ...settings, ...applySlotChange(settings, index, code) }),
    [settings, update],
  )

  const setColourMapping = useCallback((on) => setSettings((now) => ({ ...now, colourMapping: Boolean(on) })), [])

  const value = useMemo(() => {
    const [first, second] = settings.languageSlots
    return {
      ...settings,
      nextLanguage: settings.language === first ? second : first,
      setLanguage,
      setLanguageSlot,
      setColourMapping,
    }
  }, [settings, setLanguage, setLanguageSlot, setColourMapping])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
