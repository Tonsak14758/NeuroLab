import { useEffect, useRef } from 'react'
import { createDenoiseEngine } from './engine.js'
import { noiseParticles, particleBudget, sampleScreen, viewportSize } from './sampleScreen.js'
import './denoise.css'

// Clicking these never replays the intro.
const INTERACTIVE =
  'a, button, input, select, textarea, label, summary, [role="button"], [contenteditable="true"], [data-denoise-no-replay]'

/**
 * Plays a "denoising" intro when the page opens: the screen starts as random
 * coloured noise and settles into whatever is rendered inside this component.
 * Afterwards, moving the pointer adds noise locally and clicking replays it.
 */
export default function DenoiseIntro({ children, steps = 50, showStatus = true }) {
  const wrapRef = useRef(null)
  const contentRef = useRef(null)
  const canvasRef = useRef(null)
  const statusRef = useRef(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const content = contentRef.current
    const canvas = canvasRef.current
    const setPhase = (phase) => {
      wrap.dataset.phase = phase
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('static')
      return undefined
    }

    const engine = createDenoiseEngine(canvas, {
      steps,
      onPhase: setPhase,
      onStatus: (text) => {
        if (statusRef.current) statusRef.current.textContent = text
      },
      onMask: (mask) => applyMask(content, mask),
      onFail: () => {
        applyMask(content, null)
        setPhase('static')
      },
    })
    if (!engine) {
      setPhase('static')
      return undefined
    }

    const lifetime = new AbortController()
    const { signal } = lifetime
    const budget = particleBudget()
    engine.setWeak(budget.weak)

    const fit = () => {
      const { width, height } = viewportSize()
      engine.resize(width, height, Math.min(window.devicePixelRatio || 1, 2))
    }

    const resample = async () => {
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(resolve))
      if (signal.aborted) return false
      const particles = await sampleScreen(content, budget)
      if (signal.aborted) return false
      engine.setParticles(particles)
      return true
    }

    // Show noise straight away; the engine holds it until the page is sampled.
    fit()
    engine.setParticles({ ...noiseParticles(budget), ready: false })
    engine.play({ freezeAt: debugFreezeTime() })
    resample().catch(() => {
      engine.destroy()
      applyMask(content, null)
      setPhase('static')
    })

    let timer = 0
    const later = (fn) => {
      window.clearTimeout(timer)
      timer = window.setTimeout(fn, 180)
    }
    const onResize = () => {
      fit()
      later(resample)
    }
    const onLayoutChange = () => later(resample)
    const onMove = (event) => engine.pointer(event.clientX, event.clientY)
    const onDown = (event) => engine.pointer(event.clientX, event.clientY, { snap: true })
    const onOut = (event) => {
      if (!event.relatedTarget) engine.pointerLeave()
    }
    const onClick = (event) => {
      if (!engine.isIdle || event.target.closest(INTERACTIVE)) return
      engine.play({ fromCurrent: true })
    }

    window.addEventListener('resize', onResize, { signal })
    window.addEventListener('scroll', onLayoutChange, { passive: true, signal })
    document.fonts.addEventListener('loadingdone', onLayoutChange, { signal })
    window.addEventListener('pointermove', onMove, { passive: true, signal })
    window.addEventListener('pointerdown', onDown, { passive: true, signal })
    window.addEventListener('pointerout', onOut, { signal })
    wrap.addEventListener('click', onClick, { signal })

    return () => {
      lifetime.abort() // also removes every listener above
      window.clearTimeout(timer)
      engine.destroy()
      applyMask(content, null)
    }
  }, [steps])

  return (
    <div ref={wrapRef} className="denoise" data-phase="loading">
      <div ref={contentRef} className="denoise__content">
        {children}
      </div>
      <canvas ref={canvasRef} className="denoise__canvas" aria-hidden="true" />
      {showStatus && <p ref={statusRef} className="denoise__status" aria-hidden="true" />}
    </div>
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
