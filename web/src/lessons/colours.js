import { createElement, useState } from 'react'
import { useSettings } from '../settings/context.js'
import './colours.css'

// Colour mapping: each variable gets one colour, used wherever it shows: its
// symbol in a formula, the numbers put in its place, and its part of a diagram
// (a switch, a line, a slider). One setting turns it on or off everywhere:
// the palette button in any diagram (ColourButton.jsx), or Settings. It's
// remembered, and off until it's turned on.
//
// Readable on black and told apart by most colour-blind people. Each input's
// weight has a colour close to its input's. Output uses the theme green.
export const PALETTE = {
  i1: '#f5a623', // orange
  w1: '#f0e442', // yellow
  i2: '#56b4e9', // sky blue
  w2: '#b39dff', // lilac
  i3: '#2dd4bf', // teal, for pieces with a third input
  w3: '#a5f3e4', // aqua
  b: '#ff8ac2', // pink
  t: '#ffffff', // white
}

const SYMBOLS = { I1: 'i1', W1: 'w1', I2: 'i2', W2: 'w2', I3: 'i3', W3: 'w3', B: 'b', T: 't', Output: 'o' }

/**
 * The variable a formula's symbol stands for ('I1' gives 'i1'), or null for
 * signs and names. A new value keeps its colour: 'W1′' is still W1.
 */
export function variableOf(symbol) {
  return SYMBOLS[String(symbol).replace(/′$/, '')] ?? null
}

/**
 * A sentence whose parts the dictionary marks with <t>…</t> or <o>…</o>, with
 * those parts as spans named after their variable, so colour mapping can
 * colour them in every language:
 * "<t>T = 0.5</t> is above 0" → [<span data-var="t">T = 0.5</span>, " is above 0"]
 */
export function withVariables(sentence) {
  return sentence.split(/(<[to]>.*?<\/[to]>)/).map((piece, index) => {
    const tagged = /^<([to])>(.*)<\/\1>$/.exec(piece)
    return tagged ? createElement('span', { key: index, 'data-var': tagged[1] }, tagged[2]) : piece
  })
}

/** [on, setOn]: whether colour mapping is on, and how to change it. */
export function useColourMapping() {
  const { colourMapping, setColourMapping } = useSettings()
  return [colourMapping, setColourMapping]
}

/**
 * The variables' colours, read once: `values` as real colours ({ i1: '#f5a623',
 * …, o: the theme green }) for SVG, which the intro copies as an image without
 * the page's CSS; `variables` as CSS variables for the rest (colours.css).
 */
export function useVariableColours() {
  const [colours] = useState(() => {
    const green = getComputedStyle(document.documentElement).getPropertyValue('--nl-green').trim() || '#3dff8f'
    const values = { ...PALETTE, o: green }
    return { values, variables: cssVariables(values) }
  })
  return colours
}

// --v-<variable> is the colour, -dim a fainter version, -tint a background wash.
function cssVariables(colours) {
  const variables = {}
  for (const [name, hex] of Object.entries(colours)) {
    const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
    variables[`--v-${name}`] = hex
    variables[`--v-${name}-dim`] = `rgb(${r} ${g} ${b} / 0.55)`
    variables[`--v-${name}-tint`] = `rgb(${r} ${g} ${b} / 0.14)`
  }
  return variables
}
