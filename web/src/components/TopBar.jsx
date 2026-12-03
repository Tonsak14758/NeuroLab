import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../denoise/context.js'
import { languageByCode, loadLanguage } from '../i18n/languages.js'
import { useSettings } from '../settings/context.js'
import SettingsDialog from './SettingsDialog.jsx'
import './TopBar.css'

// Top-right controls: the flag of the language in use (click to switch),
// then the settings gear in the corner.
export default function TopBar() {
  const { t } = useTranslation()
  const { language, nextLanguage, setLanguage } = useSettings()
  const { transition } = useDenoise()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const current = languageByCode(language)
  const next = languageByCode(nextLanguage)
  const switchLabel = t('topbar.switchLanguage', { language: next.nativeName })

  const switchLanguage = () => {
    const fontsReady = loadLanguage(next.code) // start now, while the page dissolves
    transition(async () => {
      await fontsReady
      // flushSync puts the new text on the page right away, so it can be sampled.
      flushSync(() => setLanguage(next.code))
    })
  }

  return (
    <header className="topbar">
      <button
        type="button"
        className="topbar__button"
        data-control="languageFlag"
        aria-label={switchLabel}
        title={switchLabel}
        onClick={switchLanguage}
      >
        <img className="topbar__flag" src={current.flag} alt="" />
      </button>
      <button
        type="button"
        className="topbar__button"
        data-control="settingsButton"
        aria-label={t('topbar.settings')}
        title={t('topbar.settings')}
        aria-haspopup="dialog"
        onClick={() => setSettingsOpen(true)}
      >
        <GearIcon />
      </button>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  )
}

function GearIcon() {
  return (
    <svg className="topbar__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="6.6" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.6" strokeWidth="1.8" />
      <path
        strokeWidth="3"
        d="M12 2.4v3.2M12 18.4v3.2M2.4 12h3.2M18.4 12h3.2M5.2 5.2l2.3 2.3M16.5 16.5l2.3 2.3M5.2 18.8l2.3-2.3M16.5 7.5l2.3-2.3"
      />
    </svg>
  )
}
