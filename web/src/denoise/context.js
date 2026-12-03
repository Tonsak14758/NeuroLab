import { createContext, useContext } from 'react'

// Outside <DenoiseIntro>, transition() simply applies the change.
export const DenoiseContext = createContext({
  transition: async (change) => {
    await change()
  },
  refresh: () => {},
})

// True while the page animates: the opening intro, a dissolve or a replay.
export const AnimatingContext = createContext(false)

/**
 * Inside <DenoiseIntro>: transition(change) applies a change behind a
 * dissolve; refresh() re-samples the page after it changed in place.
 */
export function useDenoise() {
  return useContext(DenoiseContext)
}

/**
 * True while the page animates. Controls already wait during animations
 * (see duringAnimation.js); use this to show that they're waiting.
 */
export function useAnimating() {
  return useContext(AnimatingContext)
}
