import { useCallback, useEffect, useRef, useState } from 'react'

// One diagram's hint mode (hints.js): which step is showing, the props that
// mark the diagram and its sections, and moving between steps. `parts` is the
// diagram's steps in order; a diagram may leave out a section it isn't
// showing at the moment (the staircase light's sliders with Two layers).
//
//   const hints = useHints(parts)
//   <figure {...hints.root}> … <div {...hints.part('table')}> … <HintCard hints={hints} base={…} />
//
// The card goes last in the diagram: it sticks to the bottom of the screen
// while the diagram is in view, and each step scrolls its section into view
// above it (only if it isn't there already). The learner can still use the
// whole diagram while a step shows; the other sections only fade.
const TOP = 64 // px kept clear at the top of the window, for the language and settings buttons

export function useHints(parts) {
  const [index, setIndex] = useState(null) // null: hint mode is off
  const cardRef = useRef(null)
  const card = useCallback((node) => {
    cardRef.current = node
  }, []) // the card's ref (a callback, so the card can take it from the returned object)
  const on = index !== null
  const count = parts.length
  const at = on ? Math.min(index, count - 1) : -1
  const current = on ? parts[at] : null

  const start = () => setIndex(0)
  const stop = () => setIndex(null)
  const next = () => setIndex((i) => (i === null || Math.min(i, count - 1) + 1 >= count ? null : Math.min(i, count - 1) + 1))
  const back = () => setIndex((i) => (i === null ? null : Math.max(0, Math.min(i, count - 1) - 1)))

  // Esc leaves hint mode first; in a popup, the next Esc closes the popup.
  useEffect(() => {
    if (!on) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setIndex(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [on])

  // A new step: bring its section into view.
  useEffect(() => {
    const box = cardRef.current
    if (!box || !current) return
    const sections = Array.from(box.parentElement.querySelectorAll(`[data-hint-part="${current}"]`))
    if (sections.length) reveal(sections, box)
  }, [current])

  // Starting: the card takes the focus, so it's read out and Tab reaches its buttons.
  useEffect(() => {
    if (on) cardRef.current?.focus({ preventScroll: true })
  }, [on])

  return {
    on,
    at,
    count,
    current,
    card,
    start,
    stop,
    next,
    back,
    root: { 'data-hinting': on || undefined },
    part: (name) => ({ 'data-hint-part': name, 'data-hint-on': current === name || undefined }),
  }
}

// Scrolls the sections to the top of the view, unless they already show
// between the top and the card.
function reveal(sections, card) {
  const rects = sections.map((section) => section.getBoundingClientRect())
  const top = Math.min(...rects.map((r) => r.top))
  const bottom = Math.max(...rects.map((r) => r.bottom))
  const view = visible(card)
  if (top >= view.top && bottom <= view.bottom) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  sections[0].scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
}

// The part of the screen the learner sees: inside a scrolling popup, or the
// window below the buttons at the top; either way, above the card.
function visible(card) {
  let top = TOP
  let bottom = window.innerHeight
  for (let node = card.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
      const box = node.getBoundingClientRect()
      top = box.top
      bottom = box.bottom
      break
    }
  }
  return { top, bottom: Math.min(bottom, card.getBoundingClientRect().top) }
}
