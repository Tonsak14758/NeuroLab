import cnFlag from 'flag-icons/flags/4x3/cn.svg'
import gbFlag from 'flag-icons/flags/4x3/gb.svg'
import thFlag from 'flag-icons/flags/4x3/th.svg'

// Every language with a dictionary in ./locales. To add one: add its JSON
// file, register it in ./index.js and list it here. Latin text uses JetBrains
// Mono (always loaded); other scripts load their own font only when that
// language is used (add the font to --nl-font-mono too). Flags stand for
// countries, so each language says which one it shows. `speech` is the voice
// language for reading aloud.
export const LANGUAGES = [
  { code: 'en', nativeName: 'English', flag: gbFlag, speech: 'en-GB' },
  {
    code: 'th',
    nativeName: 'ไทย',
    flag: thFlag,
    speech: 'th-TH',
    fonts: () => Promise.all([import('@fontsource/chakra-petch/400.css'), import('@fontsource/chakra-petch/700.css')]),
  },
  {
    code: 'zh-CN',
    nativeName: '简体中文',
    flag: cnFlag,
    speech: 'zh-CN',
    fonts: () => Promise.all([import('@fontsource/noto-sans-sc/400.css'), import('@fontsource/noto-sans-sc/700.css')]),
  },
]

export function languageByCode(code) {
  return LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0]
}

const loaded = new Map()

/** Loads the fonts a language needs, once. Await it before showing the language. */
export function loadLanguage(code) {
  if (!loaded.has(code)) {
    // If a font fails to load (e.g. offline), carry on with the system font.
    loaded.set(code, Promise.resolve(languageByCode(code).fonts?.()).catch(() => {}))
  }
  return loaded.get(code)
}
