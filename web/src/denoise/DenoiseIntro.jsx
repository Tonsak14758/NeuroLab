import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatingContext, DenoiseContext } from './context.js'
import { usableDuringAnimation } from './duringAnimation.js'
import { createDenoiseEngine } from './engine.js'
import { noiseParticles, particleBudget, sampleScreen, viewportSize } from './sampleScreen.js'
import './denoise.css'

// Clicking these never replays the intro.
const INTERACTIVE =
  'a, button, input, select, textarea, label, summary, [role="button"], [contenteditable="true"], [data-denoise-no-replay]'

// While the page animates, these events are stopped before they reach a
// control, unless duringAnimation.js lets that control work.
const GUARDED_EVENTS = ['pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick', 'keydown', 'beforeinput', 'submit']

// After starting a dissolve, wait this long before changing the page, so the
// old page has faded out first (the CSS fade takes 0.25 s).
const FADE_OUT_MS = 280

const DEFAULT_STATUS = {
  adding: () => '> adding noise…',
  sampling: () => '> sampling noise…',
  denoising: ({ step, steps }) => `> denoising… step ${step}/${steps}`,
  done: () => '> done',
}
const defaultStatusText = (status) => DEFAULT_STATUS[status.key]?.(status) ?? ''

/**
 * Plays a "denoising" intro when the page opens: the screen starts as random
 * coloured noise and settles into whatever is rendered inside this component.
 * Afterwards, moving the pointer adds noise locally and clicking replays it.
 *
 * Content inside can call useDenoise().transition(change) to apply a change
 * (such as a new language or page) behind a dissolve: noise in, change,
 * denoise out. statusText({ key, step, steps }) words the status line, e.g.
 * per language. ambient={false} turns off the pointer noise and
 * click-to-replay, for pages people read and work on.
 *
 * While anything animates, controls wait unless duringAnimation.js lets them
 * work; useAnimating() tells components when that is.
 */
export default function DenoiseIntro({
  children,
  steps = 50,
  showStatus = true,
  statusText = defaultStatusText,
  ambient = true,
}) {
  const wrapRef = useRef(null)
  const contentRef = useRef(null)
  const canvasRef = useRef(null)
  const statusRef = useRef(null)
  const controlsRef = useRef(null) // { engine, resample, fail, later } while running
  const statusTextRef = useRef(statusText)
  const lastStatusRef = useRef(null)
  const busyRef = useRef(false)
  const ambientRef = useRef(ambient)
  const queueRef = useRef(Promise.resolve()) // transitions run one after another
  const animatingRef = useRef(true) // the page opens with the intro
  const [animating, setAnimating] = useState(true)

  // While the page animates, stop clicks, taps and keys on every control that
  // duringAnimation.js doesn't let work. Tab and browser shortcuts still work.
  useEffect(() => {
    const guard = (event) => {
      if (!animatingRef.current || usableDuringAnimation(event.target)) return
      if (event.type === 'keydown' && (event.key === 'Tab' || event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      event.stopPropagation()
    }
    for (const type of GUARDED_EVENTS) window.addEventListener(type, guard, true)
    return () => {
      for (const type of GUARDED_EVENTS) window.removeEventListener(type, guard, true)
    }
  }, [])

  useLayoutEffect(() => {
    ambientRef.current = ambient
    if (!ambient) controlsRef.current?.engine.pointerLeave()
  }, [ambient])

  // Keep the latest wording, and reword the visible status line (e.g. after a language change).
  useLayoutEffect(() => {
    statusTextRef.current = statusText
    if (statusRef.current && lastStatusRef.current) {
      statusRef.current.textContent = statusText(lastStatusRef.current)
    }
  })

  useEffect(() => {
    const wrap = wrapRef.current
    const content = contentRef.current
    const canvas = canvasRef.current
    const setPhase = (phase) => {
      wrap.dataset.phase = phase
      // Every phase but idle animates; static means there's no animation at all.
      animatingRef.current = phase !== 'idle' && phase !== 'static'
      setAnimating(animatingRef.current)
    }
    const showStatusLine = (status) => {
      lastStatusRef.current = status
      if (statusRef.current) statusRef.current.textContent = status ? statusTextRef.current(status) : ''
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('static')
      return undefined
    }

    const engine = createDenoiseEngine(canvas, {
      steps,
      onPhase: setPhase,
      onStatus: showStatusLine,
      onMask: (mask) => applyMask(content, mask),
      onFail: () => fail(),
    })
    if (!engine) {
      setPhase('static')
      return undefined
    }

    const lifetime = new AbortController()
    const { signal } = lifetime
    const budget = particleBudget()
    engine.setWeak(budget.weak)

    // Something went wrong: show the page without the animation.
    function fail() {
      controlsRef.current = null
      engine.destroy()
      applyMask(content, null)
      showStatusLine(null)
      setPhase('static')
    }

    const fit = () => {
      const { width, height } = viewportSize()
      engine.resize(width, height, Math.min(window.devicePixelRatio || 1, 2))
    }

    // Copies the page as it is now into particle targets.
    const resample = async () => {
      void content.offsetHeight // lay out new content now, so any font it needs starts loading
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(resolve))
      if (signal.aborted) return false
      const particles = await sampleScreen(content, budget)
      if (signal.aborted) return false
      engine.setParticles(particles)
      return true
    }
    const refresh = () => resample().catch(fail)
    let timer = 0
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, 180)
    }

    // Show noise straight away; the engine holds it until the page is sampled.
    fit()
    engine.setParticles({ ...noiseParticles(budget), ready: false })
    engine.play({ freezeAt: debugFreezeTime() })
    refresh()
    controlsRef.current = { engine, resample, fail, later }

    const onResize = () => {
      fit()
      later()
    }
    const onMove = (event) => {
      if (ambientRef.current) engine.pointer(event.clientX, event.clientY)
    }
    const onDown = (event) => {
      if (ambientRef.current) engine.pointer(event.clientX, event.clientY, { snap: true })
    }
    const onOut = (event) => {
      if (!event.relatedTarget) engine.pointerLeave()
    }
    const onClick = (event) => {
      if (!ambientRef.current || !engine.isIdle || busyRef.current || event.target.closest(INTERACTIVE)) return
      engine.play({ fromCurrent: true })
    }

    window.addEventListener('resize', onResize, { signal })
    window.addEventListener('scroll', later, { passive: true, signal })
    document.fonts.addEventListener('loadingdone', later, { signal })
    window.addEventListener('pointermove', onMove, { passive: true, signal })
    window.addEventListener('pointerdown', onDown, { passive: true, signal })
    window.addEventListener('pointerout', onOut, { signal })
    wrap.addEventListener('click', onClick, { signal })

    return () => {
      lifetime.abort() // also removes every listener above
      window.clearTimeout(timer)
      controlsRef.current = null
      engine.destroy()
      applyMask(content, null)
    }
  }, [steps])

  // Dissolve into noise, apply the change, then denoise into the new page.
  // `change` may be async (e.g. load fonts first); the noise holds until it's
  // done. A transition asked for while another runs waits its turn, then
  // joins the animation that's still playing.
  const transition = useCallback((change) => {
    const run = queueRef.current.then(async () => {
      const controls = controlsRef.current
      if (!controls || !controls.engine.isIdle) {
        // No animation (reduced motion, no WebGL), or one is still playing:
        // apply the change and let the animation settle into the new page.
        await change()
        if (controls) await controls.resample().catch(controls.fail)
        return
      }
      busyRef.current = true
      try {
        controls.engine.play({ fromCurrent: true, waitForTargets: true })
        await new Promise((resolve) => window.setTimeout(resolve, FADE_OUT_MS))
        await change()
        await controls.resample()
      } catch {
        controls.fail()
      } finally {
        busyRef.current = false
      }
    })
    queueRef.current = run.catch(() => {})
    return run
  }, [])

  // Re-samples after the page changed without a transition (the browser's
  // Back button, a panel opening), so the next dissolve starts from what's shown.
  const refresh = useCallback(() => {
    if (!busyRef.current) controlsRef.current?.later()
  }, [])

  const api = useMemo(() => ({ transition, refresh }), [transition, refresh])

  return (
    <DenoiseContext.Provider value={api}>
      <AnimatingContext.Provider value={animating}>
        <div ref={wrapRef} className="denoise" data-phase="loading">
          <div ref={contentRef} className="denoise__content">
            {children}
          </div>
          <canvas ref={canvasRef} className="denoise__canvas" aria-hidden="true" />
          {showStatus && <p ref={statusRef} className="denoise__status" aria-hidden="true" />}
        </div>
      </AnimatingContext.Provider>
    </DenoiseContext.Provider>
  )
}

// Hides the real page around the pointer exactly where the particles show,
// using the same falloff as the vertex shader, so the two always add up.
function applyMask(el, mask) {
  if (!mask) {
    el.style.maskImage = ''
    el.style.webkitMaskImage = ''
    return
  }
  const box = el.getBoundingClientRect()
  const x = (mask.x - box.left).toFixed(1)
  const y = (mask.y - box.top).toFixed(1)
  const stops = []
  for (let i = 0; i <= 6; i += 1) {
    const r = 0.4 + 0.1 * i // fraction of the radius, 0.4 to 1
    const particles = Math.min(1, mask.energy * 4 * (1 - smoothstep(0.4, 1, r)))
    stops.push(`rgba(0,0,0,${(1 - particles).toFixed(3)}) ${(mask.radius * r).toFixed(1)}px`)
  }
  const gradient = `radial-gradient(circle at ${x}px ${y}px, ${stops.join(', ')})`
  el.style.maskImage = gradient
  el.style.webkitMaskImage = gradient
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

// Development only: open the page with ?denoise-t=2.5 to freeze the intro at 2.5 s.
function debugFreezeTime() {
  if (!import.meta.env.DEV) return undefined
  const value = new URLSearchParams(window.location.search).get('denoise-t')
  return value === null ? undefined : Number(value)
}
