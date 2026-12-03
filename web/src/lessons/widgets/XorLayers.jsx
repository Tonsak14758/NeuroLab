import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../../denoise/context.js'
import ColourButton from '../ColourButton.jsx'
import { useColourMapping, useVariableColours } from '../colours.js'
import Maths from '../Maths.jsx'
import HintButton from '../hints/HintButton.jsx'
import HintCard from '../hints/HintCard.jsx'
import { HINTS } from '../hints/hints.js'
import { useHints } from '../hints/useHints.js'
import CaseChart from './CaseChart.jsx'
import './XorLayers.css'

// Its hint steps (the same for xor-one and xor-layers); the sliders only with One perceptron.
const HINT = HINTS['xor-one']

// Lesson 1, Multi-layer perceptrons: the staircase light (XOR).
//
// Two switches, 1 and 2 (the inputs I1 and I2; not A and B, since B is the
// bias in every formula). The light should be on when exactly one is up.
//   One perceptron: the learner moves one perceptron's weights and bias. Its
//     straight line splits the four cases on the chart, and the score says
//     how many come out right: never all four, because the two "on" corners
//     are diagonally opposite.
//   Two layers: the page's network, with the weights the text gives. Two
//     hidden perceptrons ("at least one up?", "not both up?") each draw a
//     line, and the output ("do both say yes?") lights the band between them,
//     so all four cases come out right.
// Under the drawing, each total is worked out with the switches' numbers, the
// formula above them (Maths.jsx), like the text's example.
//
// `start` picks the first mode and `switches` the first switch positions, so
// a shortcut in the text can open it on the text's example (Two layers, only
// switch 1 up). "Set to the example" goes back to that example: only switch 1
// up, and in One perceptron the text's "at least one up?" weights.
//
// With colour mapping on (../colours.js), I1, I2, W1, W2, B, T and Output each
// have their colour, as in the walk example: on the switches, the inputs, the
// lines (by weight, dashed when negative), the sliders and the working. The
// hidden perceptrons' own colours, orange and sky blue, would then read as I1
// and I2, so their lines turn white: solid for one, dashed for the other.
//
// The SVG colours are real values, because the intro copies SVG as an image;
// every label is HTML.
const FORMULA = 'I1 × W1 + I2 × W2 + B = T → Output'
const CASES = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] // [switch 1, switch 2], 1 = up
const LIGHT = '#ffd84d' // the bulb, the corners where it should be on, and where it is on
const OFF = '#7d8b84' // the corners where it should be off
const WHITE = '#ffffff'
const HIDDEN = [
  { id: 'anyUp', weights: [1, 1], bias: -0.5, colour: '#f5a623' }, // orange
  { id: 'notBoth', weights: [-1, -1], bias: 1.5, colour: '#56b4e9' }, // sky blue
]
const OUTPUT = { id: 'bothYes', weights: [1, 1], bias: -1.5, colour: LIGHT }
// One perceptron starts as "at least one up?": 3 of 4 right, only "both up" wrong.
const FIRST_ONE = { wa: 1, wb: 1, bias: -0.5 }
const EXAMPLE_SWITCHES = [1, 0] // the text's worked example: only switch 1 up
const SLIDERS = [
  ['wa', 'weight1', 'w1'],
  ['wb', 'weight2', 'w2'],
  ['bias', 'bias', 'b'],
]
const INPUT_VARS = ['i1', 'i2']
const WEIGHT_VARS = ['w1', 'w2']

export default function XorLayers({ start = 'one', switches: firstSwitches = [0, 0] }) {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const [mode, setMode] = useState(start)
  const hints = useHints(mode === 'one' ? HINT.parts : HINT.parts.filter((part) => part !== 'sliders'))
  const [switches, setSwitches] = useState(firstSwitches)
  const [one, setOne] = useState(FIRST_ONE)
  const [tried, setTried] = useState(false) // has the learner moved a slider yet?
  const [colourful] = useColourMapping()
  const { values: colours, variables } = useVariableColours()
  const [theme] = useState(() => {
    const root = getComputedStyle(document.documentElement)
    const read = (name, fallback) => root.getPropertyValue(name).trim() || fallback
    return { right: read('--nl-green', '#3dff8f'), wrong: read('--nl-red', '#ff6b6b'), dim: read('--nl-green-dim', '#1f8a4f'), bg: read('--nl-bg', '#020403') }
  })
  const text = (key, options) => t(`lessons.perceptron.xor.${key}`, options)

  // The page changed in place: re-sample it (debounced), so a dissolve starts from what's shown.
  useEffect(() => {
    refresh()
  }, [mode, switches, one, colourful, hints.current, refresh])

  // With colours on, the perceptrons are white (dashed for the second hidden one).
  const own = (colour, dashed = false) => (colourful ? { colour: WHITE, dashed } : { colour, dashed: false })
  const single = { id: 'single', name: text('single'), weights: [one.wa, one.wb], bias: one.bias, ...own(WHITE) }
  const hidden = HIDDEN.map((p, i) => ({ ...p, name: text(p.id), ...own(p.colour, i === 1) }))
  const output = { ...OUTPUT, name: text(OUTPUT.id), ...own(OUTPUT.colour) }
  // Every perceptron's total and answer for these switch positions, layer by layer.
  const run = (inputs) => {
    if (mode === 'one') return [[fire(single, inputs)]]
    const first = hidden.map((p) => fire(p, inputs))
    return [first, [fire(output, first.map((p) => p.output))]]
  }
  const answer = (inputs) => run(inputs).at(-1)[0].output
  const results = CASES.map((inputs) => ({ inputs, want: inputs[0] !== inputs[1] ? 1 : 0, got: answer(inputs) }))
  const right = results.filter((r) => r.want === r.got).length
  const layers = run(switches)
  const light = layers.at(-1)[0].output
  const should = switches[0] !== switches[1] ? 1 : 0

  const toggle = (index) => setSwitches((now) => now.map((value, i) => (i === index ? 1 - value : value)))
  const setToExample = () => {
    setSwitches(EXAMPLE_SWITCHES)
    if (mode === 'one') setOne(FIRST_ONE)
  }
  const message = right === 4 ? text('solved') : mode === 'one' && right === 3 && tried ? text('best') : text('tryMore')

  return (
    <figure
      className="xor"
      data-control="lessonWidgets"
      data-mode={mode}
      data-colours={colourful ? 'on' : 'off'}
      style={variables}
      {...hints.root}
    >
      <figcaption className="xor__caption">
        <span className="xor__title lesson-widget__title">{text('title')}</span>
        <span className="xor__hint">{text('hint')}</span>
      </figcaption>

      <div className="xor__top" {...hints.part('modes')}>
        <div className="xor__modes" role="group" aria-label={text('modes')}>
          {['one', 'layers'].map((name) => (
            <button key={name} type="button" aria-pressed={mode === name} onClick={() => setMode(name)}>
              {text(name)}
            </button>
          ))}
        </div>
        <div className="widget-tools">
          <HintButton hints={hints} />
          <ColourButton className="xor__colours" />
        </div>
      </div>

      <div className="xor__controls" {...hints.part('controls')}>
        {switches.map((on, index) => (
          <button
            key={index}
            type="button"
            className="xor__switch"
            data-var={INPUT_VARS[index]}
            aria-pressed={on === 1}
            onClick={() => toggle(index)}
          >
            {text('switch', { number: index + 1 })}: <span className="xor__switch-state">{on ? text('up') : text('down')}</span>
          </button>
        ))}
        <span className="xor__light" data-on={light === 1 || undefined} aria-live="polite">
          <Bulb on={light === 1} />
          <span>
            {text('light')}: <span className="xor__light-state">{light ? text('on') : text('off')}</span>
            {light !== should && <span className="xor__should"> ({should ? text('shouldBeOn') : text('shouldBeOff')})</span>}
          </span>
        </span>
        <button type="button" className="nl-button xor__example" onClick={setToExample}>
          {text('reset')}
        </button>
      </div>

      {/* Wide: the drawing, working and sliders on the left, the chart and score
          on the right. Narrow: one column, with the sliders under the chart. */}
      <div className="xor__body">
        <div className="xor__main">
          <Network inputs={switches} layers={layers} colourful={colourful} colours={colours} hint={hints.part('network')} />

          {/* Each layer's totals under the formula. The output layer's inputs are the hidden answers. */}
          <div className="xor__working" {...hints.part('working')}>
            {layers.map((layer, l) => (
              <div key={layer[0].id} className="xor__layer">
                {mode === 'layers' && <p className="xor__layer-name">{text(l === 0 ? 'hidden' : 'output')}</p>}
                <Maths formula={FORMULA} rows={layer.map((p) => [p.name, p.line])} legend={l === 0 ? text('legend') : text('outputInputs')} />
              </div>
            ))}
          </div>

          {mode === 'one' && (
            <div className="xor__sliders" {...hints.part('sliders')}>
              {SLIDERS.map(([key, label, variable]) => (
                <label key={key} className="xor__slider" data-var={variable}>
                  <span>{text(label)}</span>
                  <span className="xor__slider-value">{number(one[key])}</span>
                  <input
                    type="range"
                    min="-2"
                    max="2"
                    step="0.1"
                    value={one[key]}
                    onChange={(event) => {
                      setOne((now) => ({ ...now, [key]: Number(event.target.value) }))
                      setTried(true)
                    }}
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="xor__side" {...hints.part('chart')}>
          <CaseChart
            className="xor__chart"
            results={results}
            ring={switches}
            lines={mode === 'one' ? [single] : hidden}
            theme={theme}
            labels={{
              chart: text('chart'),
              wantOn: text('shouldBeOn'),
              wantOff: text('shouldBeOff'),
              saysOn: text('saysOn'),
            }}
          />
          <p className="xor__score" data-solved={right === 4 || undefined} aria-live="polite">
            <span className="xor__score-count">{text('score', { right })}</span> {message}
          </p>
        </div>
      </div>
      <HintCard hints={hints} base={HINT.base} />
    </figure>
  )
}

// One perceptron's total and answer (the step function: 1 above 0), and the
// line of numbers under FORMULA, term by term: "1 × 1 + 0 × 1 + (−0.5) = 0.5 → 1".
// The bias is added, and negative numbers go in brackets, as in the walk example.
function fire(p, inputs) {
  const total = round(p.weights[0] * inputs[0] + p.weights[1] * inputs[1] + p.bias)
  const output = total > 0 ? 1 : 0
  const term = (value) => (value < 0 ? `(${number(value)})` : number(value))
  const line = `${inputs[0]} × ${term(p.weights[0])} + ${inputs[1]} × ${term(p.weights[1])} + ${term(p.bias)} = ${number(total)} → ${output}`
  return { ...p, total, output, line }
}

// The perceptrons as a drawing: the switches, then each layer, joined by lines
// that are bright when the number they carry is 1. Left to right when there's
// room, top to bottom when narrow (the CSS picks one of each pair of line
// drawings). With colours on, a line has its weight's colour: W1 from the first
// input of a perceptron, W2 from the second, dashed when the weight is negative.
function Network({ inputs, layers, colourful, colours, hint }) {
  const across = ['auto', ...layers.flatMap(() => ['minmax(1.25rem, 1fr)', 'minmax(0, 7.5rem)'])].join(' ')
  const down = ['auto', ...layers.flatMap(() => ['1.75rem', 'auto'])].join(' ')
  const slot = (count, i) => (count === 1 ? '1 / span 2' : String(i + 1))
  const centre = (count, i) => (count === 1 ? 50 : i === 0 ? 25 : 75)

  const parts = inputs.map((value, i) => (
    <span
      key={`input-${i}`}
      className="xor__node xor__node--input"
      data-var={INPUT_VARS[i]}
      data-on={value === 1 || undefined}
      style={{ '--lane': 1, '--slot': slot(2, i) }}
    >
      <span className="xor__node-name">I{i + 1}</span>
      <span className="xor__node-value">{value}</span>
    </span>
  ))
  let previous = inputs.map((value, i) => ({ value, at: centre(2, i) }))
  layers.forEach((layer, l) => {
    const lane = 2 + l * 2
    const lines = layer.flatMap((p, j) =>
      previous.map((from, k) => ({
        from: from.at,
        to: centre(layer.length, j),
        on: from.value === 1,
        colour: colourful ? colours[WEIGHT_VARS[k]] : p.colour,
        dashed: colourful && p.weights[k] < 0,
      })),
    )
    const drawn = (across) =>
      lines.map((line, k) => (
        <line
          key={k}
          x1={across ? 0 : line.from}
          y1={across ? line.from : 0}
          x2={across ? 100 : line.to}
          y2={across ? line.to : 100}
          stroke={line.colour}
          strokeOpacity={line.on ? 0.95 : 0.25}
          strokeWidth="2"
          strokeDasharray={line.dashed ? '5 4' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))
    parts.push(
      <span key={`links-${l}`} className="xor__links" style={{ '--lane': lane, '--slot': '1 / span 2' }} aria-hidden="true">
        <svg className="xor__links-across" viewBox="0 0 100 100" preserveAspectRatio="none">
          {drawn(true)}
        </svg>
        <svg className="xor__links-down" viewBox="0 0 100 100" preserveAspectRatio="none">
          {drawn(false)}
        </svg>
      </span>,
    )
    layer.forEach((p, j) =>
      parts.push(
        <span
          key={p.id}
          className="xor__node"
          data-on={p.output === 1 || undefined}
          style={{ '--lane': lane + 1, '--slot': slot(layer.length, j), '--node': p.colour, '--node-tint': tint(p.colour) }}
        >
          <span className="xor__node-name">{p.name}</span>
          <span className="xor__node-total" data-var="t">
            T = {number(p.total)}
          </span>
          <span className="xor__node-value" data-var="o">
            {p.output}
          </span>
        </span>,
      ),
    )
    previous = layer.map((p, j) => ({ value: p.output, at: centre(layer.length, j) }))
  })

  return (
    <div className="xor__network" {...hint}>
      <div className="xor__net" style={{ '--across': across, '--down': down }}>
        {parts}
      </div>
    </div>
  )
}

function Bulb({ on }) {
  return (
    <svg className="xor__bulb" viewBox="0 0 24 24" aria-hidden="true">
      {on && <circle cx="12" cy="10" r="9.5" fill={LIGHT} fillOpacity="0.25" />}
      <path
        d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3z"
        fill={on ? LIGHT : 'none'}
        stroke={on ? LIGHT : OFF}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.5 18.5h5 M10.5 21h3" fill="none" stroke={on ? LIGHT : OFF} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

// A colour's light wash for the HTML nodes, as plain rgb() so the intro can read it.
function tint(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r} ${g} ${b} / 0.14)`
}

function round(value) {
  return Math.round(value * 10) / 10
}

// 1, −0.5, 1.5: whole numbers without ".0", and a real minus sign.
function number(value) {
  const r = round(value)
  return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace('-', '−')
}
