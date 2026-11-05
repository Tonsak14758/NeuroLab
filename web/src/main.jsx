import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import i18n from './i18n/index.js'
import { loadLanguage } from './i18n/languages.js'
import './index.css'
import App from './App.jsx'
import SettingsProvider from './settings/SettingsProvider.jsx'

// Load the saved language's fonts first, so the intro samples the right letters.
loadLanguage(i18n.language).then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </StrictMode>,
  )
})
