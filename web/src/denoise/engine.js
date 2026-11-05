// WebGL particle engine for the denoise intro.
//
// Every particle has a "home" (a pixel of the real page). The noise level
// `sigma` goes from 1 (pure noise) to 0 (the clean page). As in a diffusion
// model, each step removes the same fraction of the remaining noise, so a
// blurry page appears early and keeps getting sharper.

const T_NOISE = 0.5 // seconds of pure noise before denoising starts
const T_DENOISE = 3.5 // seconds from noise to the clean page
const T_SETTLE = 0.35 // glow pulse once the page is clean
const T_HANDOFF = 0.65 // cross-fade from particles to the real page
const T_RENOISE = 0.7 // replay: seconds spent adding the noise back

// Per particle: home (2), colour (3), seed (4), scatter x/y (2), kind (1).
export const FLOATS_PER_PARTICLE = 12

const CONTEXT_OPTIONS = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: false,
}

const VERTEX_SHADER = `
precision highp float;

attribute vec2 aHome;
attribute vec3 aColor;
attribute vec4 aSeed;
attribute vec3 aScatter; // xy: random screen position (0..1), z: 1 = page pixel, 0 = pure noise

uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uSigma;
uniform float uIntro;
uniform vec2 uPointer;
uniform float uEnergy;
uniform float uRadius;
uniform float uPoint;
uniform float uGlow;

varying vec3 vColor;
varying float vAlpha;
varying float vSoft;

vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

void main() {
  float minDim = min(uRes.x, uRes.y);
  float isPage = aScatter.z;

  // Smooth drift, different for every particle.
  vec2 flow = vec2(
    sin(uTime * (0.35 + aSeed.x) + aSeed.y * 6.2832) + 0.5 * sin(uTime * (1.3 + aSeed.z) + aSeed.w * 6.2832),
    cos(uTime * (0.40 + aSeed.y) + aSeed.z * 6.2832) + 0.5 * cos(uTime * (1.1 + aSeed.w) + aSeed.x * 6.2832)
  ) / 1.5;

  // Fresh random noise about 30 times a second: the "static".
  vec2 jitter = hash22(aSeed.xy * 913.7 + floor(uTime * 30.0)) * 2.0 - 1.0;

  // Gaussian offset (Box-Muller) that slowly rotates, so the noise boils.
  float spin = (fract(aSeed.w * 7.31) > 0.5 ? 1.0 : -1.0) * (0.5 + aSeed.z);
  float angle = 6.2832 * aSeed.y + uTime * spin;
  vec2 gauss = sqrt(-2.0 * log(max(aSeed.x, 0.0001))) * vec2(cos(angle), sin(angle));

  // Geometric noise schedule: 0.6 x the screen at sigma = 1, exactly 0 at sigma = 0.
  float scale = minDim * 0.6 * (pow(400.0, uSigma - 1.0) - 0.0025) / 0.9975;
  vec2 pos = aHome + gauss * scale * 0.5 + jitter * scale * 0.08;

  // At the very start the noise fills the whole screen.
  vec2 field = aScatter.xy * uRes + flow * minDim * 0.05 + jitter * minDim * 0.01;
  pos = mix(pos, field, smoothstep(0.7, 1.0, uSigma));

  // After the intro, the pointer stirs the page: nearby letters fizz into
  // particles in place (so they keep their shape) and settle when it stops.
  float d = distance(aHome, uPointer);
  float local = uEnergy * (1.0 - smoothstep(uRadius * 0.4, uRadius, d)) * isPage;
  vec2 away = (aHome - uPointer) / max(d, 1.0);
  pos += (away * uRadius * 0.05 + gauss * uRadius * 0.08 + jitter * uRadius * 0.03) * local;

  // Intro noise is multicoloured; pointer noise keeps the page's own colour.
  vec3 randomColor = hsv2rgb(vec3(aSeed.w, 0.9, 1.0));
  vColor = mix(aColor, randomColor, smoothstep(0.2, 0.75, uSigma)) * uGlow;
  vSoft = uSigma;

  // 0.65 when clean in the intro (glow blending adds up), 0.95 for pointer noise.
  float pageAlpha = mix(mix(0.95, 0.65, uIntro), 0.9, uSigma) * max(uIntro, min(1.0, local * 4.0));
  float noiseAlpha = 0.85 * smoothstep(0.35, 0.85, uSigma) * uIntro;
  vAlpha = mix(noiseAlpha, pageAlpha, isPage);

  // Slightly bigger dots for pointer noise, so they cover the letters fully.
  gl_PointSize = uPoint * (1.0 + 1.5 * uSigma + 0.6 * local + 0.2 * (1.0 - uIntro)) * mix(1.3, 1.0, isPage) * uDpr;
  vec2 clip = pos / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  if (vAlpha < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision mediump float;

varying vec3 vColor;
varying float vAlpha;
varying float vSoft;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  // Bright core with a soft rim; the rim is wider while noisy.
  float edge = mix(0.7, 0.2, vSoft);
  float a = vAlpha * (1.0 - smoothstep(edge, 1.0, r));
  if (a < 0.003) discard;
  // Valid premultiplied colour (rgb never above alpha), so every browser
  // composites it the same way.
  gl_FragColor = vec4(min(vColor, vec3(1.0)) * a, a);
}
`

const UNIFORMS = ['uRes', 'uDpr', 'uTime', 'uSigma', 'uIntro', 'uPointer', 'uEnergy', 'uRadius', 'uPoint', 'uGlow']

/**
 * Creates the engine, or returns null when WebGL isn't available.
 * Callbacks: onPhase('intro' | 'handoff' | 'idle'), onStatus(text),
 * onMask({ x, y, radius, energy } | null), onFail().
 */
export function createDenoiseEngine(canvas, { steps = 50, onPhase, onStatus, onMask, onFail } = {}) {
  const gl = canvas.getContext('webgl2', CONTEXT_OPTIONS) || canvas.getContext('webgl', CONTEXT_OPTIONS)
  if (!gl) return null
  const program = linkProgram(gl)
  if (!program) return null

  const attrib = {
    home: gl.getAttribLocation(program, 'aHome'),
    color: gl.getAttribLocation(program, 'aColor'),
    seed: gl.getAttribLocation(program, 'aSeed'),
    scatter: gl.getAttribLocation(program, 'aScatter'),
  }
  const uniform = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]))
  const buffer = gl.createBuffer()

  const s = {
    mode: 'waiting', // waiting | intro | idle | off
    width: 1,
    height: 1,
    dpr: 1,
    weak: false,
    count: 0,
    drawCount: 0,
    ready: false, // true once the particles come from the real page
    pending: null, // new particles waiting until the screen is pure noise
    quality: 1,
    point: 2,
    clock: 0,
    elapsed: 0,
    frozen: null,
    renoise: 0,
    handedOff: false,
    sigma: 1,
    glow: 1,
    status: '',
    blur: -1,
    energy: 0,
    radius: 100,
    hasPointer: false,
    pointer: { x: -1e5, y: -1e5 },
    target: { x: -1e5, y: -1e5 },
    raf: 0,
    lastNow: 0,
    skipped: 0,
    frameTimes: [],
  }

  const onContextLost = (event) => {
    event.preventDefault()
    stop()
    s.mode = 'off'
    onFail?.()
  }
  canvas.addEventListener('webglcontextlost', onContextLost)

  function stop() {
    if (s.raf) cancelAnimationFrame(s.raf)
    s.raf = 0
    s.lastNow = 0
  }

  function loop() {
    if (!s.raf && s.mode !== 'off') s.raf = requestAnimationFrame(frame)
  }

  // Reports { key, step, steps } (or null), so the page can word it in any language.
  function setStatus(key, step = 0) {
    const id = key ? `${key}:${step}` : ''
    if (id === s.status) return
    s.status = id
    onStatus?.(key ? { key, step, steps } : null)
  }

  function setBlur(px) {
    const value = Math.round(px * 4) / 4
    if (value === s.blur) return
    s.blur = value
    canvas.style.filter = value > 0 ? `blur(${value}px)` : ''
  }

  function frame(now) {
    s.raf = 0
    const dt = s.lastNow ? Math.min(0.1, (now - s.lastNow) / 1000) : 0
    s.lastNow = now
    s.clock = (s.clock + dt) % 1000
    let more = false
    if (s.mode === 'intro') more = stepIntro(dt)
    else if (s.mode === 'idle') more = stepIdle(dt)
    render(s.frozen ?? s.clock)
    if (more && s.frozen === null) loop()
    else s.lastNow = 0
  }

  function stepIntro(dt) {
    // Time only moves while frames are drawn, so a background tab doesn't
    // skip the animation. Until the page has been sampled, stay in pure noise.
    if (s.frozen === null) {
      s.elapsed += dt
      if (!s.ready) s.elapsed = Math.min(s.elapsed, s.renoise + T_NOISE)
    }
    const t = s.frozen ?? s.elapsed
    adaptQuality(dt)

    // New particles that arrived while noise was still being added: swap them
    // in now that the screen is pure noise.
    if (s.pending && t >= s.renoise) {
      applyParticles(s.pending)
      s.pending = null
    }

    let local = t
    let sigma
    if (s.renoise > 0 && local < s.renoise) {
      const u = local / s.renoise
      sigma = u * u * (3 - 2 * u)
      setStatus('adding')
    } else {
      local -= s.renoise
      if (local < T_NOISE) {
        sigma = 1
        setStatus('sampling')
      } else if (local < T_NOISE + T_DENOISE) {
        const u = (local - T_NOISE) / T_DENOISE
        sigma = 1 - u
        setStatus('denoising', Math.min(steps, Math.max(1, Math.round(u * steps))))
      } else {
        sigma = 0
        setStatus('done')
      }
    }
    s.sigma = sigma

    const settle = local - (T_NOISE + T_DENOISE)
    s.glow = settle > 0 && settle < T_SETTLE ? 1 + 0.6 * Math.sin((Math.PI * settle) / T_SETTLE) : 1
    setBlur(sigma * (s.weak ? 1 : 2))

    if (settle >= T_SETTLE && !s.handedOff) {
      s.handedOff = true
      onPhase?.('handoff')
    }
    if (settle >= T_SETTLE + T_HANDOFF) {
      enterIdle()
      return false
    }
    return true
  }

  // If the device is slow, draw fewer particles. They are shuffled, so drawing
  // the first N is an even sample. The first frames after a page load are often
  // uneven, so skip them and use the median of the next 45.
  function adaptQuality(dt) {
    if (s.frozen !== null || dt === 0 || s.frameTimes.length >= 45) return
    s.skipped += 1
    if (s.skipped <= 10) return
    s.frameTimes.push(dt)
    if (s.frameTimes.length < 45) return
    const median = [...s.frameTimes].sort((a, b) => a - b)[22]
    if (median > 0.024) {
      s.quality = Math.max(0.35, (s.quality * 0.016) / median)
      s.drawCount = Math.round(s.count * s.quality)
    }
  }

  function enterIdle() {
    s.mode = 'idle'
    s.sigma = 0
    s.glow = 1
    setBlur(0)
    setStatus(null)
    render(s.clock)
    onPhase?.('idle')
  }

  function stepIdle(dt) {
    const k = 1 - Math.exp(-dt / 0.06)
    s.pointer.x += (s.target.x - s.pointer.x) * k
    s.pointer.y += (s.target.y - s.pointer.y) * k
    s.energy *= Math.exp(-dt / 0.55)
    if (s.energy < 0.004) {
      s.energy = 0
      onMask?.(null)
      return false
    }
    onMask?.({ x: s.pointer.x, y: s.pointer.y, radius: s.radius, energy: s.energy })
    return true
  }

  function applyParticles({ data, count, step, ready = true }) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    s.count = count
    s.drawCount = Math.round(count * s.quality)
    s.point = Math.max(1.6, step * 1.5)
    s.ready = ready
  }

  function bindAttrib(location, size, offset) {
    if (location < 0) return
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS_PER_PARTICLE * 4, offset * 4)
  }

  function render(time) {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!s.drawCount || s.mode === 'waiting' || s.mode === 'off') return
    const intro = s.mode === 'intro' ? 1 : 0
    if (!intro && s.energy === 0) return

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    bindAttrib(attrib.home, 2, 0)
    bindAttrib(attrib.color, 3, 2)
    bindAttrib(attrib.seed, 4, 5)
    bindAttrib(attrib.scatter, 3, 9)

    gl.uniform2f(uniform.uRes, s.width, s.height)
    gl.uniform1f(uniform.uDpr, s.dpr)
    gl.uniform1f(uniform.uTime, time)
    gl.uniform1f(uniform.uSigma, intro ? s.sigma : 0)
    gl.uniform1f(uniform.uIntro, intro)
    gl.uniform2f(uniform.uPointer, s.pointer.x, s.pointer.y)
    gl.uniform1f(uniform.uEnergy, intro ? 0 : s.energy)
    gl.uniform1f(uniform.uRadius, s.radius)
    gl.uniform1f(uniform.uPoint, s.point)
    gl.uniform1f(uniform.uGlow, s.glow)

    gl.enable(gl.BLEND)
    // Intro: colours add up (glow) while alpha builds up normally.
    // Pointer noise: normal blending, so particles keep the page's exact colour.
    if (intro) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.POINTS, 0, s.drawCount)
  }

  return {
    get isIdle() {
      return s.mode === 'idle'
    },

    setWeak(weak) {
      s.weak = weak
    },

    resize(width, height, dpr) {
      s.width = width
      s.height = height
      s.dpr = dpr
      s.radius = Math.min(150, Math.max(56, Math.min(width, height) * 0.12))
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      if (!s.raf) render(s.frozen ?? s.clock)
    },

    // { data, count, step, ready }. ready: false for placeholder noise shown
    // while the page is sampled.
    setParticles(particles) {
      // During a replay, wait until the screen is pure noise before swapping
      // in new targets, so the swap can't be seen.
      if (s.mode === 'intro' && s.renoise > 0 && s.elapsed < s.renoise) {
        s.pending = particles
        return
      }
      s.pending = null
      applyParticles(particles)
      if (!s.raf) render(s.frozen ?? s.clock)
    },

    // Starts the intro. fromCurrent: add noise to the clean page first (replay).
    // waitForTargets: hold the noise until setParticles() brings the new page.
    // freezeAt: development aid that renders one frame at that time.
    play({ fromCurrent = false, waitForTargets = false, freezeAt } = {}) {
      if (s.mode === 'off') return
      s.mode = 'intro'
      s.renoise = fromCurrent ? T_RENOISE : 0
      if (waitForTargets) s.ready = false
      s.elapsed = 0
      s.handedOff = false
      s.frozen = Number.isFinite(freezeAt) ? freezeAt : null
      s.energy = 0
      onMask?.(null)
      onPhase?.('intro')
      stop()
      loop()
    },

    pointer(x, y, { snap = false } = {}) {
      if (s.mode !== 'idle' || !s.count) return
      if (snap || !s.hasPointer) {
        s.pointer.x = s.target.x = x
        s.pointer.y = s.target.y = y
        s.hasPointer = true
        if (snap) return
      }
      const distance = Math.hypot(x - s.target.x, y - s.target.y)
      s.target.x = x
      s.target.y = y
      s.energy = Math.min(1, s.energy + Math.min(0.3, distance / 90))
      loop()
    },

    pointerLeave() {
      s.hasPointer = false
    },

    destroy() {
      stop()
      s.mode = 'off'
      canvas.removeEventListener('webglcontextlost', onContextLost)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      canvas.style.filter = ''
    },
  }
}

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  console.warn('[denoise] shader error:', gl.getShaderInfoLog(shader))
  gl.deleteShader(shader)
  return null
}

function linkProgram(gl) {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  if (!vertex || !fragment) return null
  const program = gl.createProgram()
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  console.warn('[denoise] link error:', gl.getProgramInfoLog(program))
  gl.deleteProgram(program)
  return null
}
