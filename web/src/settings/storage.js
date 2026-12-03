import { LANGUAGES } from '../i18n/languages.js'

const STORAGE_KEY = 'neurolab.settings.v1'
const DEFAULT_SLOTS = ['en', 'th']

const isLanguage = (code) => LANGUAGES.some((language) => language.code === code)

/** Saved settings, or the defaults if there are none (or storage is blocked). */
export function loadSettings() {
  let saved = null
  try {
    saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    // Private mode or blocked storage: use the defaults.
  }
  const slots = saved?.languageSlots
  const languageSlots =
    Array.isArray(slots) && slots.length === 2 && slots.every(isLanguage) && slots[0] !== slots[1]
      ? [...slots]
      : [...DEFAULT_SLOTS]
  const language = languageSlots.includes(saved?.language) ? saved.language : languageSlots[0]
  // Colour mapping in lessons (lessons/colours.js): off until it's turned on.
  const colourMapping = saved?.colourMapping === true
  return { languageSlots, language, colourMapping }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage blocked: the settings last until the page closes.
  }
}

/**
 * Puts `code` into language slot `index`. If the other slot already has it,
 * the two swap, so the flag always toggles between two different languages.
 * If the language in use is no longer in a slot, the new one takes over.
 */
export function applySlotChange({ languageSlots, language }, index, code) {
  const slots = [...languageSlots]
  const other = 1 - index
  if (slots[other] === code) slots[other] = slots[index]
  slots[index] = code
  return { languageSlots: slots, language: slots.includes(language) ? language : code }
}
