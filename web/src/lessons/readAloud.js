import { useCallback, useEffect, useRef, useState } from 'react'

// Reading lesson text aloud with the browser's own speech engine (the Web
// Speech API, the same voices as Edge's "Read aloud"). It's free, works
// offline with the device's voices and needs no server.
export const speechSupported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/**
 * Lesson text blocks (see LessonText.jsx) as things to say, one per paragraph,
 * bullet point or calculation, keyed the way LessonText keys them: "2", or
 * "2.1" for the second point of block 2. A calculation says each line with its
 * label, not the symbols. Widgets are skipped. `words` says the maths signs in
 * the reader's language: { times, plus, minus, negative, equals, output,
 * through, gives }.
 */
export function speakableUnits(blocks, words) {
  const units = []
  blocks.forEach((block, index) => {
    if (Array.isArray(block)) {
      block.forEach((item, itemIndex) => units.push({ key: `${index}.${itemIndex}`, text: speakable(item, words) }))
    } else if (typeof block === 'string') {
      units.push({ key: String(index), text: speakable(block, words) })
    } else if (block && typeof block.maths === 'string') {
      const lines = (block.rows ?? []).map(([label, line]) => `${label ? `${label}: ` : ''}${speakable(line, words)}`)
      units.push({ key: String(index), text: lines.join('. ') })
    }
  })
  return units.filter((unit) => unit.text)
}

// "1 × 0.4 − 0.5 = −0.1" → "1 times 0.4 minus 0.5 equals minus 0.1", without
// the ** of bold, and a link, "[walk example](perceptron-walk)" or
// "[History page](/perceptron/explanation/history)", as its words. In a
// calculation, "+ (−0.5)" is said "minus 0.5", other brackets go, a named step
// "0.5 → sigmoid → 0.62" is "0.5 through sigmoid gives 0.62", and "→ 1" is
// "so the output is 1".
function speakable(text, words) {
  return String(text)
    .replaceAll('**', '')
    .replace(/\[([^\]]+)\]\([\w/-]+\)/g, '$1')
    .replace(/→ ([A-Za-z]\w*) →/g, ` ${words.through ?? ''} $1 ${words.gives ?? ''} `) // a named step
    .replace(/\+ \(−([\d.]+)\)/g, '− $1') // adding a negative number is taking it away
    .replace(/\((−?[\d.]+)\)/g, '$1') // a number in brackets
    .replace(/(^|[\s(])−(?=\d)/g, `$1${words.negative} `) // a negative number
    .replace(/−/g, ` ${words.minus} `) // taking away
    .replace(/×/g, ` ${words.times} `)
    .replace(/\s\+\s/g, ` ${words.plus} `)
    .replace(/=/g, ` ${words.equals} `)
    .replace(/→/g, ` ${words.output ?? ''} `)
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The best voice for a language such as "en-GB": the exact language first,
 * then natural-sounding and online voices. Null when the device has none.
 */
function pickVoice(lang) {
  const wanted = lang.toLowerCase()
  const base = wanted.split('-')[0]
  let best = null
  let bestScore = -1
  for (const voice of window.speechSynthesis.getVoices()) {
    const voiceLang = voice.lang.replace('_', '-').toLowerCase()
    if (voiceLang.split('-')[0] !== base) continue
    const score = (voiceLang === wanted ? 4 : 0) + (/natural|neural|online/i.test(voice.name) ? 2 : 0) + (voice.localService ? 0 : 1)
    if (score > bestScore) {
      best = voice
      bestScore = score
    }
  }
  return best
}

/**
 * Reads lesson text aloud, one page at a time. `reading` is { part, key }
 * for the sentence being read; `noVoice` names a part that couldn't be read
 * because the device has no voice for the language. A new language or page,
 * or leaving the page, stops the reading.
 */
export function useReadAloud(lang, pageKey) {
  const [reading, setReading] = useState(null)
  const [noVoice, setNoVoice] = useState(null) // { part, lang, pageKey }
  const runRef = useRef(0) // events from a stopped reading are ignored

  const stop = useCallback(() => {
    runRef.current += 1
    if (speechSupported && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel()
    }
    setReading(null)
  }, [])

  useEffect(() => stop, [lang, pageKey, stop])

  const start = useCallback(
    (part, units) => {
      if (!speechSupported || units.length === 0) return
      stop()
      const synth = window.speechSynthesis
      const voice = pickVoice(lang)
      // Voices load in the background; if they're in and none fits, say so rather than mumble.
      if (!voice && synth.getVoices().length > 0) {
        setNoVoice({ part, lang, pageKey })
        return
      }
      setNoVoice(null)
      const run = runRef.current
      const mine = () => runRef.current === run
      // Queue everything now, inside the click: phones only allow speech that a tap starts.
      units.forEach((unit, index) => {
        const utterance = new window.SpeechSynthesisUtterance(unit.text)
        utterance.lang = lang
        if (voice) utterance.voice = voice
        utterance.onstart = () => mine() && setReading({ part, key: unit.key })
        if (index === units.length - 1) utterance.onend = () => mine() && setReading(null)
        utterance.onerror = (event) => {
          if (mine() && event.error !== 'interrupted' && event.error !== 'canceled') setReading(null)
        }
        synth.speak(utterance)
      })
      setReading({ part, key: units[0].key })
    },
    [lang, pageKey, stop],
  )

  // The "no voice" note only applies to the language and page it was for.
  const noVoicePart = noVoice && noVoice.lang === lang && noVoice.pageKey === pageKey ? noVoice.part : null
  return { reading, noVoice: noVoicePart, start, stop }
}
