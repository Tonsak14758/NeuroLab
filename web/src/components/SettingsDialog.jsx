import { useEffect, useId, useRef } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../denoise/context.js'
import { LANGUAGES, loadLanguage } from '../i18n/languages.js'
import { useSettings } from '../settings/context.js'
import { applySlotChange } from '../settings/storage.js'
import './SettingsDialog.css'

// General settings. Rendered into <body>, outside the intro, so the panel is
// never part of the animation. The language switch is the first option.
export default function SettingsDialog({ open, onClose }) {
  const { t } = useTranslation()
  const settings = useSettings()
  const { transition } = useDenoise()
  const dialogRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const changeSlot = (index, code) => {
    const next = applySlotChange(settings, index, code)
    if (next.language === settings.language) {
      settings.setLanguageSlot(index, code)
      return
    }
    // The language in use changes too: switch the page behind a dissolve.
    const fontsReady = loadLanguage(next.language)
    transition(async () => {
      await fontsReady
      flushSync(() => settings.setLanguageSlot(index, code))
    })
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="settings"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose() // a click on the backdrop
      }}
    >
      <div className="settings__panel">
        <div className="settings__header">
          <h2 id={titleId} className="settings__title">
            {t('settings.title')}
          </h2>
          <button type="button" className="settings__close" aria-label={t('settings.close')} onClick={onClose}>
            ×
          </button>
        </div>

        <section className="settings__section">
          <h3 className="settings__heading">{t('settings.languageSwitch.heading')}</h3>
          <p className="settings__hint">{t('settings.languageSwitch.hint')}</p>
          {settings.languageSlots.map((code, index) => (
            <label key={index} className="settings__field">
              <span>{t('settings.languageSwitch.slot', { number: index + 1 })}</span>
              <select value={code} onChange={(event) => changeSlot(index, event.target.value)}>
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.nativeName}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </section>
      </div>
    </dialog>,
    document.body,
  )
}
