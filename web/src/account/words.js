// Six words open a guest account. They come from the BIP39 English list:
// 2,048 short, distinct words, so there are 2048^6 (about 7 × 10^19)
// combinations and guessing someone's words is hopeless.
export const WORD_COUNT = 6

let wordlist = null
let wordSet = null

/** Loads the word list, a separate download fetched only for logging in. */
export function loadWordlist() {
  wordlist ??= import('@scure/bip39/wordlists/english.js').then(
    (module) => module.wordlist,
    (error) => {
      wordlist = null // let the next call try the download again
      throw error
    },
  )
  return wordlist
}

/** Picks six words with the browser's cryptographic random number generator. */
export async function makeWords() {
  const list = await loadWordlist()
  // 65,536 is a multiple of 2,048, so every word is equally likely.
  const picks = crypto.getRandomValues(new Uint16Array(WORD_COUNT))
  return Array.from(picks, (n) => list[n % list.length]).join(' ')
}

/**
 * Tidies typed words ("1. Apple, banana…" becomes "apple banana …") and checks
 * them. Resolves to { words } or { error: { key, params } }.
 */
export async function checkWords(text) {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean)
  if (words.length !== WORD_COUNT) return { error: { key: 'format' } }
  wordSet ??= new Set(await loadWordlist())
  const unknown = words.find((word) => !wordSet.has(word))
  if (unknown) return { error: { key: 'unknownWord', params: { word: unknown } } }
  return { words: words.join(' ') }
}
