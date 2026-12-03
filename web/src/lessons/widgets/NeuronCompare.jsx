import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../../denoise/context.js'
import HintButton from '../hints/HintButton.jsx'
import HintCard from '../hints/HintCard.jsx'
import { HINTS } from '../hints/hints.js'
import { useHints } from '../hints/useHints.js'
import './NeuronCompare.css'

// Lesson 1, History: a real neuron and a perceptron, side by side.
//
// Switch the two signals on and off. In the neuron they run along the
// dendrites into the cell body, which fills up; past its firing level, pulses
// run down the axon at uneven times, more often when the signals are stronger
// (see PULSES). The perceptron
// beside it adds up the same inputs times their weights, plus the bias, and
// answers 1 or 0 however strong they are. The numbers are the walk example's:
// weights 0.6 and 0.4 and a bias of −0.5, so the neuron's firing level is 0.5.
//
// Tap a pair (Dendrites ↔ Inputs, …) to light up both parts and read how they
// match. Matching parts share a colour, the same as in the walk example's
// colour mode. The intro copies the drawings as images, so their colours are
// real values, set here; the labels are HTML over the drawings.
const WEIGHTS = [0.6, 0.4]
const BIAS = -0.5
const PAIRS = [
  { id: 'inputs', neuron: 'dendrites', perceptron: 'inputs', colour: '#f5a623' }, // orange
  { id: 'weights', neuron: 'synapses', perceptron: 'weights', colour: '#f0e442' }, // yellow
  { id: 'total', neuron: 'cellBody', perceptron: 'total', colour: '#ffffff' }, // white
  { id: 'bias', neuron: 'firingLevel', perceptron: 'bias', colour: '#ff8ac2' }, // pink
  { id: 'output', neuron: 'axon', perceptron: 'output', colour: null }, // the theme green, read at mount
]
// Pulses over time. A real neuron doesn't fire like a clock: the gaps between
// its pulses are uneven and look random, partly because it also hears from
// thousands of other neurons that aren't drawn here. Stronger signals still
// mean more pulses on average. Every pulse is the same size, and after each
// one the neuron rests a moment, so two never touch. Each pattern is fixed
// (seeded), runs about 24 s and then loops, so it's cheap on phones and the
// same on every visit. These seeds keep "many" busier than "fewer" in every
// stretch of the strip: 10 to 15 pulses on screen against 4 to 8.
const STRIP = 300 // the strip's width, in its own drawing units
const STRIP_SPEED = 50 // strip units per second
const AXON_SPEED = 80 // axon units per second; the axon is 100 long
const PULSE_LENGTH = 4 // a pulse on the axon, in axon units
const REST = 10 // the shortest gap between pulses, in strip units (a spike is 6 wide)
const PULSES = {
  fast: pulseTrain(51, 24), // seed, average gap in strip units
  slow: pulseTrain(120, 48),
}

export default function NeuronCompare() {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const somaClip = `compare-soma-${useId().replace(/[^\w-]/g, '')}`
  const [signals, setSignals] = useState([1, 1])
  const [selected, setSelected] = useState(null)
  const hints = useHints(HINTS['neuron-perceptron'].parts)
  const [colour] = useState(() => {
    const green = getComputedStyle(document.documentElement).getPropertyValue('--nl-green').trim() || '#3dff8f'
    return Object.fromEntries(PAIRS.map((pair) => [pair.id, pair.colour ?? green]))
  })
  const text = (key, options) => t(`lessons.perceptron.compare.${key}`, options)

  const charge = round(signals[0] * WEIGHTS[0] + signals[1] * WEIGHTS[1]) // what the cell body gathers, 0 to 1
  const total = round(charge + BIAS)
  const output = total > 0 ? 1 : 0
  const rate = output ? (total >= 0.5 ? 'fast' : 'slow') : null
  const pulses = rate && PULSES[rate]

  // The page changed in place: re-sample it (debounced), so a dissolve starts from what's shown.
  useEffect(() => {
    refresh()
  }, [signals, selected, hints.current, refresh])

  // The axon's pulses and the strip's spikes share one loop. Both start in the
  // same render, but the browser can start them a frame apart, so once both
  // are running, the axon takes the strip's start time.
  const box = useRef(null)
  useEffect(() => {
    const strip = box.current?.querySelector('.compare__spikes')?.getAnimations()[0]
    const axon = box.current?.querySelector('.compare__pulse')?.getAnimations()[0]
    if (!strip || !axon) return
    Promise.all([strip.ready, axon.ready])
      .then(() => {
        if (axon.effect?.target?.isConnected) axon.startTime = strip.startTime
      })
      .catch(() => {}) // replaced before it started (the rate changed): nothing to line up
  }, [rate])

  // A picked pair stays bright; the other parts fade back.
  const shown = (pair) => (selected && selected !== pair ? 0.2 : 1)
  const toggle = (index) => setSignals((now) => now.map((value, i) => (i === index ? 1 - value : value)))
  // A label over a drawing, at (x, y) in its 300 × 160 drawing units.
  const label = (x, y, pair, content, kind = '') => (
    <span
      className={`compare__label ${kind}`}
      style={{ left: `${(x / 300) * 100}%`, top: `${(y / 160) * 100}%`, color: colour[pair], opacity: shown(pair) }}
    >
      {content}
    </span>
  )
  const flow = (d, on) =>
    on && (
      <path
        className="compare__flow"
        d={d}
        pathLength="100"
        fill="none"
        stroke={colour.inputs}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="8 92"
        opacity={shown('inputs')}
      />
    )

  return (
    <div ref={box} className="compare" data-control="lessonWidgets" style={pairVariables(colour)} {...hints.root}>
      <div className="compare__top">
        <p className="compare__title lesson-widget__title">{text('title')}</p>
        <span className="widget-tools">
          <HintButton hints={hints} />
        </span>
      </div>
      <p className="compare__hint">{text('hint')}</p>

      <div className="compare__signals" {...hints.part('signals')}>
        {signals.map((on, index) => (
          <button key={index} type="button" className="compare__signal" aria-pressed={on === 1} onClick={() => toggle(index)}>
            {text('signal', { number: index + 1 })}: <span className="compare__signal-state">{on ? text('on') : text('off')}</span>
          </button>
        ))}
      </div>

      <div className="compare__sides">
        <figure className="compare__side" {...hints.part('neuron')}>
          <figcaption className="compare__name">{text('neuron')}</figcaption>
          <div className="compare__drawing">
            <svg viewBox="0 0 300 160" aria-hidden="true">
              <defs>
                <clipPath id={somaClip}>
                  <circle cx="160" cy="80" r="24.5" />
                </clipPath>
              </defs>
              {/* Two other neurons' axons bring the signals to synapses on the dendrites. */}
              <g opacity={shown('inputs')} fill="none" stroke={colour.inputs} strokeLinecap="round" strokeLinejoin="round">
                <path d="M 4 22 L 43 27" strokeWidth="2" strokeOpacity={signals[0] ? 1 : 0.35} />
                <path d="M 4 138 L 43 133" strokeWidth="2" strokeOpacity={signals[1] ? 1 : 0.35} />
                <path d="M 136 70 C 115 58 100 48 82 42 L 58 30 M 82 42 L 64 55 M 101 50 L 93 31" strokeWidth="2.5" />
                <path d="M 136 90 C 115 102 100 112 82 118 L 58 130 M 82 118 L 64 105 M 101 110 L 93 129" strokeWidth="2.5" />
                <path d="M 146 57 L 133 35 L 119 27 M 133 35 L 137 19" strokeWidth="2" />
              </g>
              {/* The synapses, bigger for a stronger connection. */}
              <g opacity={shown('weights')} fill={colour.weights}>
                <circle cx="49" cy="28" r={2 + 6.5 * WEIGHTS[0]} fillOpacity={signals[0] ? 1 : 0.35} />
                <circle cx="49" cy="132" r={2 + 6.5 * WEIGHTS[1]} fillOpacity={signals[1] ? 1 : 0.35} />
              </g>
              {/* The cell body fills with what arrives. */}
              <g opacity={shown('total')}>
                {charge > 0 && (
                  <rect x="134" y={106 - 52 * charge} width="52" height={52 * charge} fill={colour.total} fillOpacity="0.3" clipPath={`url(#${somaClip})`} />
                )}
                <circle cx="160" cy="80" r="26" fill="none" stroke={colour.total} strokeWidth="2.5" />
                <circle cx="169" cy="69" r="5" fill="none" stroke={colour.total} strokeOpacity="0.55" strokeWidth="1.5" />
              </g>
              {/* Its firing level: fill past this line, and the neuron fires. */}
              <line x1="136" y1="80" x2="184" y2="80" stroke={colour.bias} strokeWidth="2" strokeDasharray="4 3" opacity={shown('bias')} />
              {/* The axon, with its insulating sheath, branching into terminals. */}
              <g opacity={shown('output') * (output ? 1 : 0.45)} fill="none" stroke={colour.output} strokeLinecap="round">
                <path d="M 186 80 H 262" strokeWidth="3" />
                {[194, 218, 242].map((x) => (
                  <rect key={x} x={x} y="75" width="16" height="10" rx="5" fill={colour.output} fillOpacity="0.25" strokeWidth="1.5" />
                ))}
                <path d="M 262 80 L 281 67 M 262 80 H 286 M 262 80 L 281 93" strokeWidth="2" />
                {[
                  [283, 66],
                  [289, 80],
                  [283, 94],
                ].map(([cx, cy]) => (
                  <circle key={cy} cx={cx} cy={cy} r="3" fill={colour.output} stroke="none" />
                ))}
              </g>
              {/* Moving signals and pulses (the intro's copy shows them standing still). */}
              {flow('M 4 22 L 43 27 L 58 30 L 82 42 C 100 48 115 58 136 70', signals[0] === 1)}
              {flow('M 4 138 L 43 133 L 58 130 L 82 118 C 100 112 115 102 136 90', signals[1] === 1)}
              {/* Each pulse leaves the cell body as its spike enters the strip below.
                  A new rate starts both afresh (the key), so they stay in step. */}
              {pulses && (
                <path
                  key={rate}
                  className={`compare__pulse compare__pulse--${rate}`}
                  d="M 186 80 H 289"
                  pathLength="100"
                  fill="none"
                  stroke={colour.output}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={pulses.dashes}
                  strokeDashoffset={pulses.from}
                  style={{ '--from': pulses.from, '--to': pulses.to, '--duration': `${pulses.duration}s` }}
                  opacity={shown('output')}
                />
              )}
            </svg>
            {label(49, 9, 'weights', text('synapses'))}
            {label(97, 80, 'inputs', text('dendrites'))}
            {label(160, 123, 'total', text('cellBody'))}
            {label(216, 50, 'bias', text('firingLevel'))}
            {label(228, 102, 'output', text('axon'))}
          </div>
          <p className="compare__status">{rate ? text(rate === 'fast' ? 'firesFast' : 'firesSlow') : text('quiet')}</p>
          <Timeline key={rate ?? 'quiet'} name={text('overTime')} colour={colour.output} opacity={shown('output')} pulses={pulses} />
        </figure>

        <figure className="compare__side" {...hints.part('perceptron')}>
          <figcaption className="compare__name">{text('perceptron')}</figcaption>
          <div className="compare__drawing">
            <svg viewBox="0 0 300 160" aria-hidden="true">
              {/* Each input's line to the total, thicker for a bigger weight. */}
              <g opacity={shown('weights')} stroke={colour.weights} strokeLinecap="round">
                <path d="M 57 45 L 137 72" strokeWidth={1 + 6 * WEIGHTS[0]} strokeOpacity={signals[0] ? 1 : 0.3} />
                <path d="M 57 115 L 137 88" strokeWidth={1 + 6 * WEIGHTS[1]} strokeOpacity={signals[1] ? 1 : 0.3} />
              </g>
              <g opacity={shown('inputs')} stroke={colour.inputs} strokeWidth="2.5">
                <circle cx="42" cy="40" r="15" fill={colour.inputs} fillOpacity={signals[0] ? 0.25 : 0} />
                <circle cx="42" cy="120" r="15" fill={colour.inputs} fillOpacity={signals[1] ? 0.25 : 0} />
              </g>
              {/* The bias joins the total from below. */}
              <g opacity={shown('bias')} stroke={colour.bias} strokeWidth="2" fill="none">
                <path d="M 160 131 V 105" strokeDasharray="4 3" />
                <circle cx="160" cy="140" r="9" />
              </g>
              <circle cx="160" cy="80" r="24" fill={colour.total} fillOpacity="0.08" stroke={colour.total} strokeWidth="2.5" opacity={shown('total')} />
              {/* The step: above 0 gives 1, otherwise 0. Then the output. */}
              <g opacity={shown('output')} fill="none" stroke={colour.output} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M 184 80 H 196" />
                <rect x="196" y="66" width="28" height="28" rx="4" />
                <path d="M 201 88 H 210 V 72 H 219" />
                <path d="M 224 80 H 237 M 232 76 L 237 80 L 232 84" />
                <rect x="240" y="58" width="54" height="44" rx="6" fill={colour.output} fillOpacity={output ? 0.2 : 0} strokeOpacity={output ? 1 : 0.5} />
              </g>
              {flow('M 57 45 L 137 72', signals[0] === 1)}
              {flow('M 57 115 L 137 88', signals[1] === 1)}
            </svg>
            {label(42, 9, 'inputs', text('input', { number: 1 }))}
            {label(42, 40, 'inputs', signals[0], 'compare__value')}
            {label(42, 151, 'inputs', text('input', { number: 2 }))}
            {label(42, 120, 'inputs', signals[1], 'compare__value')}
            {label(98, 45, 'weights', `W1 = ${number(WEIGHTS[0])}`)}
            {label(98, 115, 'weights', `W2 = ${number(WEIGHTS[1])}`)}
            {label(160, 71, 'total', text('total'), 'compare__small')}
            {label(160, 88, 'total', number(total), 'compare__value')}
            {label(201, 140, 'bias', `B = ${number(BIAS)}`)}
            {label(267, 70, 'output', text('output'), 'compare__small')}
            {label(267, 88, 'output', output, 'compare__value')}
          </div>
          <p className="compare__status">{text('answer', { total: number(total), output })}</p>
          <Timeline name={text('overTime')} colour={colour.output} opacity={shown('output')} level={output} />
        </figure>
      </div>

      <div className="compare__pairs" role="group" aria-label={text('pairs')} {...hints.part('pairs')}>
        {PAIRS.map((pair) => (
          <button
            key={pair.id}
            type="button"
            className="compare__pair"
            data-pair={pair.id}
            aria-pressed={selected === pair.id}
            onClick={() => setSelected((now) => (now === pair.id ? null : pair.id))}
          >
            {text(pair.neuron)}
            <span aria-hidden="true"> ↔ </span>
            {text(pair.perceptron)}
          </button>
        ))}
      </div>
      <p className="compare__explain" aria-live="polite" {...hints.part('pairs')}>
        {selected ? text(`explain.${selected}`) : text('notice')}
      </p>
      <HintCard hints={hints} base={HINTS['neuron-perceptron'].base} />
    </div>
  )
}

// What each side sends out over time, the newest on the right. A firing
// neuron sends uneven pulses (see PULSES); a perceptron holds one answer.
function Timeline({ name, colour, opacity, pulses = null, level = null }) {
  return (
    <div className="compare__time" style={{ opacity }}>
      <span className="compare__time-name">{name}</span>
      <svg viewBox={`0 0 ${STRIP} 40`} aria-hidden="true">
        <path d={`M 0 30 H ${STRIP}`} stroke={colour} strokeOpacity="0.25" strokeWidth="1" />
        {pulses ? (
          <g className="compare__spikes" style={{ '--loop': `${pulses.length}px`, '--duration': `${pulses.duration}s` }}>
            <path d={pulses.spikes} fill="none" stroke={colour} strokeWidth="2" strokeLinejoin="round" />
          </g>
        ) : (
          <path d={`M 0 ${level ? 8 : 30} H ${STRIP}`} fill="none" stroke={colour} strokeWidth="2" />
        )}
      </svg>
    </div>
  )
}

// One looping pattern of pulses, drawn twice over: as spikes on the strip,
// which slides left by one loop, and as a dash pattern running down the axon.
// A gap is a short rest plus a random wait, rarely more than three times the
// average (so "fewer" never goes silent for long).
function pulseTrain(seed, mean) {
  const random = seeded(seed)
  const times = [] // where each pulse sits in the loop, in strip units
  let length = 0
  while (length < 1200) {
    times.push(length)
    length += Math.round(REST + Math.min(-(mean - REST) * Math.log(1 - random()), 3 * mean))
  }
  const duration = length / STRIP_SPEED

  // The strip: the loop, then its start again, so sliding by one loop is seamless.
  let spikes = 'M -10 30'
  for (const x of [...times, ...times.filter((x) => x < STRIP + 10).map((x) => x + length)]) {
    spikes += ` L ${x} 30 L ${x + 2} 6 L ${x + 4} 36 L ${x + 6} 30`
  }
  spikes += ` H ${length + STRIP + 20}`

  // The axon: a pulse sets off as its spike reaches the strip's right edge,
  // (x − STRIP) / STRIP_SPEED seconds into the loop. With the dash offset
  // falling by AXON_SPEED a second, that puts its dash here in the pattern.
  const loop = AXON_SPEED * duration
  const starts = times.map((x) => mod(((STRIP - x) * AXON_SPEED) / STRIP_SPEED, loop)).sort((a, b) => a - b)
  const dashes = starts.flatMap((start, i) => [PULSE_LENGTH, (starts[i + 1] ?? starts[0] + loop) - start - PULSE_LENGTH])
  return {
    times,
    length,
    duration,
    spikes,
    dashes: dashes.map((value) => Math.round(value * 100) / 100).join(' '),
    from: -starts[0],
    to: -starts[0] - loop,
  }
}

// The same "random" numbers every time, from a seed (mulberry32).
function seeded(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function mod(value, by) {
  return ((value % by) + by) % by
}

// Each pair's colour for the HTML parts (signal and pair buttons), as CSS
// variables: the colour, a fainter edge and a light tint. Plain rgb() values,
// not color-mix(), so the intro can read them.
function pairVariables(colour) {
  return Object.fromEntries(
    PAIRS.flatMap(({ id }) => {
      const hex = /^#[\da-f]{6}$/i.test(colour[id]) ? colour[id] : '#3dff8f'
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return [
        [`--pair-${id}`, colour[id]],
        [`--pair-${id}-edge`, `rgb(${r} ${g} ${b} / 0.45)`],
        [`--pair-${id}-tint`, `rgb(${r} ${g} ${b} / 0.16)`],
      ]
    }),
  )
}

function round(value) {
  return Math.round(value * 10) / 10
}

function number(value) {
  return round(value).toFixed(1).replace('-', '−')
}
