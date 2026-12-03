import { useCallback, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useDenoise } from './denoise/context.js'

// Minimal routing: the page follows the address bar, so links, refresh and
// the browser's Back and Forward buttons work. Paths are relative to Vite's
// base URL ("/dashboard" may live at "/neurolab/dashboard" once deployed).
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

function readPath() {
  const { pathname } = window.location
  const path = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname
  return path.replace(/\/+$/, '') || '/'
}

let path = readPath()
const listeners = new Set()
// How the latest move to `to` happened, so the new page can pick where to
// scroll: 'keep' (a link that asked to keep the scroll position), 'history'
// (the browser's Back or Forward) or 'new' (anything else).
let move = { to: null, how: 'new' }

function setPath(next) {
  if (next === path) return
  path = next
  for (const listener of listeners) listener()
}

window.addEventListener('popstate', () => {
  move = { to: readPath(), how: 'history' }
  setPath(readPath())
})

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The current path, such as "/" or "/dashboard". */
export function usePath() {
  return useSyncExternalStore(subscribe, () => path)
}

/** The current path, for event handlers. */
export function currentPath() {
  return path
}

/** The full address of a path, for links. */
export function href(to) {
  return BASE + to
}

/** True for a plain left click, with no keys held that mean "open in a new tab". */
export function isPlainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}

/**
 * Changes the address and the page straight away. Pages start at the top,
 * unless `keepScroll` asks to stay where the page is scrolled to (for links
 * that stay in place on screen, like a lesson's topic tabs).
 */
export function navigate(to, { replace = false, keepScroll = false } = {}) {
  move = { to, how: keepScroll ? 'keep' : 'new' }
  if (to !== path || replace) window.history[replace ? 'replaceState' : 'pushState'](null, '', href(to))
  setPath(to)
}

/**
 * How the latest move to `to` happened: 'keep' if its link asked to keep the
 * scroll position, 'history' for the browser's Back or Forward, else 'new'.
 * Asking uses it up.
 */
export function takeMove(to) {
  const how = move.to === to ? move.how : 'new'
  move = { to: null, how: 'new' }
  return how
}

/**
 * Returns go(to, update): navigates behind a dissolve. `update` runs in the
 * same render as the page change, e.g. to show the user as logged in.
 */
export function useGo() {
  const { transition } = useDenoise()
  return useCallback(
    (to, update) =>
      transition(async () => {
        flushSync(() => {
          update?.()
          navigate(to)
        })
      }),
    [transition],
  )
}
