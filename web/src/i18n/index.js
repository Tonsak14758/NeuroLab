import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { loadSettings } from '../settings/storage.js'
import en from './locales/en.json'
import th from './locales/th.json'
import zhCN from './locales/zh-CN.json'

// All text in the app comes from these dictionaries: components use t('key').
i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    th: { translation: th },
    'zh-CN': { translation: zhCN },
  },
  lng: loadSettings().language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes text
  react: { useSuspense: false },
  initAsync: false,
})

// Keep <html lang> (fonts, line breaking, screen readers) and the tab title in step.
function syncDocument(language) {
  document.documentElement.lang = language
  document.title = i18n.t('app.name')
}
syncDocument(i18n.language)
i18n.on('languageChanged', syncDocument)

export default i18n
