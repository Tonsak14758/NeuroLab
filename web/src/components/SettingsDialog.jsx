import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../denoise/context.js'
import { LANGUAGES, loadLanguage } from '../i18n/languages.js'
import { useSettings } from '../settings/context.js'
import { applySlotChange } from '../settings/storage.js'
import Dialog from './Dialog.jsx'
import './SettingsDialog.css'

// General settings. The language switch is the first option, then colour
// mapping in lessons (the same setting as the palette button in a diagram).
export default function SettingsDialog({ open, onClose }) {
  const { t } = useTranslation()
  const settings = useSettings()
  const { transition } = useDenoise()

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

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('settings.title')}
      closeLabel={t('settings.close')}
      className="settings"
      control="settings"
    >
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

      <section className="settings__section">
        <h3 className="settings__heading">{t('settings.colours.heading')}</h3>
        <p className="settings__hint">{t('settings.colours.hint')}</p>
        <label className="settings__field settings__field--switch">
          <span>{t('settings.colours.label')}</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.colourMapping}
            onChange={(event) => settings.setColourMapping(event.target.checked)}
          />
        </label>
      </section>
    </Dialog>
  )
}
