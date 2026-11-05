import { createContext, useContext } from 'react'

// Outside <DenoiseIntro>, transition() simply applies the change.
export const DenoiseContext = createContext({ transition: async (change) => change() })

/** Lets content inside <DenoiseIntro> change behind a dissolve: transition(() => …). */
export function useDenoise() {
  return useContext(DenoiseContext)
}
