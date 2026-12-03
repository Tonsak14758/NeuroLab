import { useSyncExternalStore } from 'react'
import { getSupabase, SESSION_STORAGE_KEY, supabaseConfigured } from '../data/supabase.js'
import { checkWords, makeWords } from './words.js'

// Guest accounts. Each device signs in to Supabase anonymously, then joins an
// account with its six words (see NeuroLabSQL/01_accounts.sql). The account
// this device is logged in to is kept in localStorage as { accountId, words },
// so the dashboard can show the words again. `fresh` marks a brand-new account.
const STORAGE_KEY = 'neurolab.account.v1'

/** A failure the login dialog can explain: `key` names a message in login.errors. */
export class AccountError extends Error {
  constructor(key, { params, cause } = {}) {
    super(`Account error: ${key}`, { cause })
    this.name = 'AccountError'
    this.key = key
    this.params = params
  }
}

function loadAccount() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (typeof saved?.accountId === 'string' && typeof saved?.words === 'string') {
      return { accountId: saved.accountId, words: saved.words, fresh: false }
    }
  } catch {
    // Unreadable or blocked storage: logged out.
  }
  return null
}

let account = loadAccount()
const listeners = new Set()

function setAccount(next) {
  account = next
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify({ accountId: next.accountId, words: next.words }))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: the login lasts until the page closes.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The account this device is logged in to, or null. */
export function useAccount() {
  return useSyncExternalStore(subscribe, () => account)
}

/** Shows an account from createGuestAccount() or openAccount() as logged in. */
export function logIn(record) {
  setAccount(record)
}

/** Forgets the account on this device. Call leaveAccount() first. */
export function forgetAccount() {
  setAccount(null)
}

/** Makes a new account with six fresh words and joins this device to it. */
export async function createGuestAccount() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const words = await withWordlist(makeWords)
    try {
      const accountId = await callAccountFunction('create_guest_account', { words })
      return { accountId, words, fresh: true }
    } catch (error) {
      // Another account already has these words (about 1 in 10^19): pick new ones.
      if (error.cause?.code !== '23505') throw error
    }
  }
  throw new AccountError('failed')
}

/** Joins this device to the account with the six words typed in `text`. */
export async function openAccount(text) {
  const checked = await withWordlist(() => checkWords(text))
  if (checked.error) throw new AccountError(checked.error.key, { params: checked.error.params })
  const accountId = await callAccountFunction('open_account', { words: checked.words })
  if (!accountId) throw new AccountError('wrongWords')
  return { accountId, words: checked.words, fresh: false }
}

/** Removes this device from its account and ends its session. Works offline too. */
export async function leaveAccount() {
  if (supabaseConfigured) {
    try {
      const supabase = await getSupabase()
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        await supabase.rpc('leave_account')
        await supabase.auth.signOut()
      }
    } catch {
      // Offline: the session is still removed from this device below.
    }
  }
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // Storage blocked: nothing was saved.
  }
}

async function withWordlist(task) {
  try {
    return await task()
  } catch (cause) {
    throw new AccountError('network', { cause }) // the word list didn't download
  }
}

async function connect() {
  if (!supabaseConfigured) {
    if (import.meta.env.DEV) {
      console.warn('Accounts are off: fill in web/.env.local (see web/.env.example), then restart npm run dev.')
    }
    throw new AccountError('notConfigured')
  }
  try {
    return await getSupabase()
  } catch (cause) {
    throw new AccountError('network', { cause })
  }
}

// Each device has its own anonymous Supabase user. Reuse the one from an
// earlier try if it's still there, so failed attempts don't pile up users.
async function startDeviceSession(supabase, { renew = false } = {}) {
  if (!renew) {
    const { data } = await supabase.auth.getSession()
    if (data.session) return
  }
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw serverError(error)
}

async function callAccountFunction(name, args) {
  const supabase = await connect()
  await startDeviceSession(supabase)
  let result = await supabase.rpc(name, args)
  if (result.error && (result.status === 401 || result.error.code === '23503')) {
    // This device's user no longer exists on the server: start again with a new one.
    await supabase.auth.signOut({ scope: 'local' })
    await startDeviceSession(supabase, { renew: true })
    result = await supabase.rpc(name, args)
  }
  if (result.error) throw serverError(result.error, result.status)
  return result.data
}

function serverError(error, status = error.status) {
  const cause = error
  if (error.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed/i.test(error.message)) {
    return new AccountError('network', { cause })
  }
  if (status === 429 || error.code === 'over_request_rate_limit') return new AccountError('rateLimited', { cause })
  if (error.code === 'anonymous_provider_disabled') {
    console.error('Turn on anonymous sign-ins: Supabase > Authentication > Sign In / Providers.', error)
    return new AccountError('guestOff', { cause })
  }
  if (error.code === 'PGRST202') {
    console.error('Run NeuroLabSQL/01_accounts.sql in the Supabase SQL Editor.', error)
    return new AccountError('serverNotReady', { cause })
  }
  console.error(error)
  return new AccountError('failed', { cause })
}
