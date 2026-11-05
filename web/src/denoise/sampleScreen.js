// Turns whatever is on screen inside `root` into particle targets.
//
// It redraws text, backgrounds, borders, images, inline SVGs and canvases
// onto an off-screen canvas, then samples its pixels, so new content joins
// the intro automatically. Add data-denoise="off" to an element to leave it
// (and everything inside it) out. Gradients and shadows are not redrawn.

import { FLOATS_PER_PARTICLE as FLOATS } from './engine.js'

/** Visible page size in CSS pixels, without scrollbars (matches a fixed overlay). */
export function viewportSize() {
  const { clientWidth, clientHeight } = document.documentElement
  return { width: Math.max(1, clientWidth), height: Math.max(1, clientHeight) }
}

/** How many particles this device should use. */
export function particleBudget() {
  const { width, height } = viewportSize()
  const area = width * height
  const weak =
    window.matchMedia('(pointer: coarse)').matches ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 4
  return {
    weak,
    budget: clamp(Math.round(area / 45), 3000, weak ? 12000 : 30000),
    noise: clamp(Math.round(area / 170), 2000, weak ? 5000 : 12000),
  }
}

/** Random particles to show straight away while the page is being sampled. */
export function noiseParticles({ budget, noise }) {
  const { width, height } = viewportSize()
  const count = budget + noise
  const data = new Float32Array(count * FLOATS)
  for (let p = 0; p < count; p += 1) {
    const o = p * FLOATS
    data[o] = Math.random() * width
    data[o + 1] = Math.random() * height
    data[o + 2] = 1
    data[o + 3] = 1
    data[o + 4] = 1
    for (let k = 5; k <= 10; k += 1) data[o + k] = Math.random()
    data[o + 11] = p < budget ? 1 : 0
  }
  return { data, count, step: 2 }
}

/** Samples the visible part of `root` into particle data for the engine. */
export async function sampleScreen(root, { budget, noise }) {
  const { width, height } = viewportSize()

  let pixels
  try {
    pixels = await rasterize(root, width, height, true)
  } catch {
    // A cross-origin image made the canvas unreadable: try again without media.
    pixels = await rasterize(root, width, height, false)
  }

  let ink = 0
  for (let i = 0; i < pixels.length; i += 4) if (isInk(pixels, i)) ink += 1
  const step = Math.max(1, Math.sqrt(ink / budget))

  // Jittered grid sampling: even coverage without visible rows.
  const page = []
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      const px = clamp(Math.floor(x + (Math.random() - 0.5) * step * 0.6), 0, width - 1)
      const py = clamp(Math.floor(y + (Math.random() - 0.5) * step * 0.6), 0, height - 1)
      const i = (py * width + px) * 4
      if (isInk(pixels, i)) page.push(px + 0.5, py + 0.5, pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255)
    }
  }

  const pageCount = page.length / 5
  const count = pageCount + noise
  const data = new Float32Array(count * FLOATS)
  const theme = cssColorToRgb(getComputedStyle(root).color)

  for (let p = 0; p < count; p += 1) {
    const o = p * FLOATS
    if (p < pageCount) {
      const q = p * 5
      data[o] = page[q]
      data[o + 1] = page[q + 1]
      data[o + 2] = page[q + 2]
      data[o + 3] = page[q + 3]
      data[o + 4] = page[q + 4]
      data[o + 11] = 1
    } else {
      // Pure-noise particles: they fill the screen at the start and fade out.
      data[o] = Math.random() * width
      data[o + 1] = Math.random() * height
      data[o + 2] = theme[0]
      data[o + 3] = theme[1]
      data[o + 4] = theme[2]
      data[o + 11] = 0
    }
    for (let k = 5; k <= 10; k += 1) data[o + k] = Math.random()
  }

  shuffle(data, count)
  return { data, count, step }
}

async function rasterize(root, width, height, withMedia) {
  // Images must be loaded to be drawn (fonts are awaited by the caller).
  await Promise.all(Array.from(root.querySelectorAll('img'), (img) => img.decode().catch(() => {})))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const pending = []
  paintNode(ctx, root, withMedia, pending)
  await Promise.all(pending)
  return ctx.getImageData(0, 0, width, height).data
}

function paintNode(ctx, node, withMedia, pending) {
  if (node.nodeType === Node.TEXT_NODE) {
    paintText(ctx, node)
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const el = node
  if (el.dataset?.denoise === 'off') return
  const style = getComputedStyle(el)
  if (style.display === 'none') return

  const visible = style.visibility !== 'hidden'
  const rect = el.getBoundingClientRect()
  if (visible) paintBox(ctx, style, rect)

  const tag = el.localName
  if (tag === 'img' || tag === 'canvas' || tag === 'video') {
    if (visible && withMedia) paintMedia(ctx, el, rect)
    return
  }
  if (tag === 'svg') {
    if (visible) pending.push(paintSvg(ctx, el, style, rect))
    return
  }
  for (const child of el.childNodes) paintNode(ctx, child, withMedia, pending)
}

function paintBox(ctx, style, rect) {
  if (rect.width < 1 || rect.height < 1) return
  const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width / 2, rect.height / 2)

  if (alphaOf(style.backgroundColor) > 0) {
    ctx.fillStyle = style.backgroundColor
    roundRect(ctx, rect.left, rect.top, rect.width, rect.height, radius)
    ctx.fill()
  }

  const sides = ['Top', 'Right', 'Bottom', 'Left']
  const widths = sides.map((side) => {
    const line = style[`border${side}Style`]
    return line === 'none' || line === 'hidden' ? 0 : parseFloat(style[`border${side}Width`]) || 0
  })
  const colors = sides.map((side) => style[`border${side}Color`])

  if (widths.every((w) => w === widths[0]) && colors.every((c) => c === colors[0])) {
    if (widths[0] > 0 && alphaOf(colors[0]) > 0) {
      const w = widths[0]
      ctx.strokeStyle = colors[0]
      ctx.lineWidth = w
      roundRect(ctx, rect.left + w / 2, rect.top + w / 2, rect.width - w, rect.height - w, Math.max(0, radius - w / 2))
      ctx.stroke()
    }
    return
  }
  const [top, right, bottom, left] = widths
  fillSide(ctx, colors[0], rect.left, rect.top, rect.width, top)
  fillSide(ctx, colors[1], rect.right - right, rect.top, right, rect.height)
  fillSide(ctx, colors[2], rect.left, rect.bottom - bottom, rect.width, bottom)
  fillSide(ctx, colors[3], rect.left, rect.top, left, rect.height)
}

function fillSide(ctx, color, x, y, width, height) {
  if (width <= 0 || height <= 0 || alphaOf(color) === 0) return
  ctx.fillStyle = color
  ctx.fillRect(x, y, width, height)
}

function paintText(ctx, node) {
  const text = node.nodeValue
  const el = node.parentElement
  if (!el || !text || !text.trim()) return
  const style = getComputedStyle(el)
  if (style.visibility === 'hidden' || alphaOf(style.color) === 0) return

  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  ctx.fillStyle = style.color
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing

  // Place each word exactly where the browser laid it out. Words come from the
  // browser's own word breaker, so languages without spaces (Thai, Chinese,
  // Japanese) work too.
  const lang = el.closest('[lang]')?.getAttribute('lang') || undefined
  const range = document.createRange()
  for (const word of segments(text, lang, 'word')) {
    if (!word.segment.trim()) continue
    range.setStart(node, word.index)
    range.setEnd(node, word.index + word.segment.length)
    const rects = range.getClientRects()
    if (rects.length === 1) {
      drawWord(ctx, transform(word.segment, style.textTransform), rects[0])
    } else if (rects.length > 1) {
      // The word wraps across lines: place each character (with its vowel
      // and tone marks) on its own.
      for (const char of segments(word.segment, lang, 'grapheme')) {
        range.setStart(node, word.index + char.index)
        range.setEnd(node, word.index + char.index + char.segment.length)
        const rect = range.getClientRects()[0]
        if (rect) drawWord(ctx, transform(char.segment, style.textTransform), rect)
      }
    }
  }
}

const segmenters = new Map()

// Splits text into words or characters (graphemes), with a simple fallback
// for browsers without Intl.Segmenter.
function segments(text, lang, granularity) {
  if (typeof Intl === 'undefined' || !Intl.Segmenter) {
    const pattern = granularity === 'word' ? /\S+|\s+/g : /[\s\S]/gu
    return Array.from(text.matchAll(pattern), (m) => ({ segment: m[0], index: m.index }))
  }
  const key = `${lang ?? ''}|${granularity}`
  let segmenter = segmenters.get(key)
  if (!segmenter) {
    segmenter = new Intl.Segmenter(lang, { granularity })
    segmenters.set(key, segmenter)
  }
  return segmenter.segment(text)
}

function drawWord(ctx, word, rect) {
  if (rect.width < 0.5 || rect.bottom < 0 || rect.right < 0) return
  if (rect.top > ctx.canvas.height || rect.left > ctx.canvas.width) return
  const m = ctx.measureText(word)
  const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent
  const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent
  const baseline = rect.top + (rect.height - (ascent + descent)) / 2 + ascent
  ctx.fillText(word, rect.left, baseline)
}

function transform(text, mode) {
  if (mode === 'uppercase') return text.toUpperCase()
  if (mode === 'lowercase') return text.toLowerCase()
  if (mode === 'capitalize') return text.charAt(0).toUpperCase() + text.slice(1)
  return text
}

function paintMedia(ctx, el, rect) {
  // SVG images may report no natural size; drawImage below fails safely if broken.
  if (el.localName === 'img' && !el.complete) return
  if (el.localName === 'canvas' && (!el.width || !el.height)) return
  try {
    ctx.drawImage(el, rect.left, rect.top, rect.width, rect.height)
  } catch {
    // Not drawable yet (e.g. a video without data): leave it out.
  }
}

async function paintSvg(ctx, svg, style, rect) {
  if (rect.width < 1 || rect.height < 1) return
  try {
    const clone = svg.cloneNode(true)
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(rect.width))
    clone.setAttribute('height', String(rect.height))
    clone.style.color = style.color
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`
    await image.decode()
    ctx.drawImage(image, rect.left, rect.top, rect.width, rect.height)
  } catch {
    // SVGs that can't be drawn as an image are left out.
  }
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  if (radius > 0 && ctx.roundRect) ctx.roundRect(x, y, width, height, radius)
  else ctx.rect(x, y, width, height)
}

function isInk(pixels, i) {
  return pixels[i + 3] > 127 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 24
}

function alphaOf(color) {
  if (!color || color === 'transparent') return 0
  const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)/)
  if (slash) return slash[2] ? parseFloat(slash[1]) / 100 : parseFloat(slash[1])
  const rgba = color.match(/^rgba\(([^)]+)\)/)
  if (rgba) {
    const parts = rgba[1].split(',')
    return parts.length === 4 ? parseFloat(parts[3]) : 1
  }
  return 1
}

function cssColorToRgb(color) {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

function shuffle(data, count) {
  const tmp = new Float32Array(FLOATS)
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    if (i === j) continue
    const a = i * FLOATS
    const b = j * FLOATS
    tmp.set(data.subarray(a, a + FLOATS))
    data.copyWithin(a, b, b + FLOATS)
    data.set(tmp, b)
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}
