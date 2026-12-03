import { useSyncExternalStore } from 'react'
import { navigate } from '../router.js'

// The way back from links in lesson text, "[words](/target)" (PageLink.jsx).
// Following one remembers the spot it was on: the page's address, which link
// it was, and how far down the screen that link sat. The Back button
// (ReturnBar.jsx) offers the newest spot until it's used or closed; after two
// links in a row, each Back goes one step. Arriving at the newest spot's page
// some other way (Next, a tab) uses that spot up.
let spots = [] // { path, link, top, y }, newest last
let returning = null // the spot the Back button is going to
const listeners = new Set()

function set(next) {
  spots = next
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The spots to go back to, newest last. */
export function useTrail() {
  return useSyncExternalStore(subscribe, () => spots)
}

/** Remembers a spot just before a link there is followed. */
export function leave(spot) {
  set([...spots, spot])
}

/** Goes back to the newest spot (the Back button). */
export function goBack() {
  const spot = spots.at(-1)
  if (!spot) return
  returning = spot
  navigate(spot.path)
}

/** Forgets every spot (the Back button's ✕). */
export function forget() {
  returning = null
  set([])
}

/**
 * Called when the page changes to `path`, with how it got there (router's
 * takeMove). Arriving at the newest spot's page uses the spot up. It's
 * returned when the page should scroll back to it: after the Back button, or
 * the browser's Back.
 */
export function arrive(path, how) {
  const spot = spots.at(-1)
  const wanted = returning
  returning = null
  if (!spot || spot.path !== path) return null
  set(spots.slice(0, -1))
  return how === 'history' || wanted === spot ? spot : null
}

/**
 * Scrolls a page back to a spot: its link sits where it was on screen, has
 * the focus, and flashes once so the eye finds it.
 */
export function scrollBackTo(spot) {
  const link = document.querySelectorAll('.lesson-link')[spot.link]
  const place = () => {
    if (link?.isConnected) window.scrollTo(0, window.scrollY + link.getBoundingClientRect().top - spot.top)
    else window.scrollTo(0, spot.y)
  }
  place()
  requestAnimationFrame(place) // again once the page has settled
  if (!link) return
  link.focus({ preventScroll: true })
  link.dataset.flash = ''
  window.setTimeout(() => delete link.dataset.flash, 1600)
}
