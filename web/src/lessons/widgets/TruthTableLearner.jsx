import { useEffect, useReducer, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../../denoise/context.js'
import ColourButton from '../ColourButton.jsx'
import { useColourMapping, useVariableColours } from '../colours.js'
import Maths from '../Maths.jsx'
import HintButton from '../hints/HintButton.jsx'
import HintCard from '../hints/HintCard.jsx'
import { HINTS } from '../hints/hints.js'
import { useHints } from '../hints/useHints.js'
import CaseChart, { CaseLegend } from './CaseChart.jsx'
import {
  ACTIVATIONS,
  BIG_TOTAL,
  DONE_LOSS,
  MAX_STEPS,
  PARAMS,
  PRESETS,
  ROWS,
  START,
  biggestTotal,
  lossOf,
  nextStep,
  round,
  run,
  sigmoid,
  stalled,
  stopReason,
} from './threePerceptrons.js'
import './TruthTableLearner.css'

// Lesson 1, Learning: a 3-to-1 multiplexer, three inputs (I1, I2, I3) and one
// output. The learner makes a truth table by tapping each row's Target (0 or
// 1), or picks a ready-made one, and three perceptrons with sigmoid (two
// hidden, H1 and H2, then the output) find their own weights and biases to
// give the same answers.
//   Learn  plays the steps, about 20 a second, until every row is right and
//          the loss is under 0.02 (or nothing helps, or 3,000 steps pass).
//   Step   does one step, to read the working.
//   Reset  goes back to the starting weights.
// Each step tries a nudge of 0.1 on every number and moves it downhill
// (threePerceptrons.js). Under the table: how the loss is worked out for the
// chosen row, and how the next step changes one number of the chosen
// perceptron. Moving a weight or the bias by hand, or changing the table,
// starts the step count again. With reduced motion, Learn shows the end at once.
//
// "Test it", above the network: three input switches, the network's answer
// for them (Output above 0.5 counts as 1), and whether it's what the table
// wants. The switches are the chosen row: flipping one chooses that row, and
// tapping a row sets them. Moving a weight shows at once whether the answer
// still matches.
//
// "The 8 cases", under the loss chart (where one perceptron learning has its
// chart of four cases): two squares, I1 = 0 and I1 = 1, with I2 up and I3
// across (CaseChart.jsx). Filled corners want 1, the marks say whether the
// network gets each right, the tint is where it answers 1 (its edge can
// curve), and H1's and H2's lines are where their totals are 0. The chosen
// row is ringed.
//
// Big weights: with sigmoid, a note shows when a hidden total gets big
// (BIG_TOTAL): sigmoid squashes it, which keeps the numbers from exploding, but
// the curve is flat up there, so that perceptron stops learning. The
// "Activation function: Sigmoid | None" switch shows the other side: with
// None, each perceptron passes its total straight on, and learning soon makes
// the numbers explode (learning stops, and it says so).
//
// With colour mapping on (../colours.js), I1, I2, I3, the weights, B, T and the
// Output have their colours. The SVG colours are real values, because the
// intro copies SVG as an image; every label is HTML.
const PERCEPTRONS = [
  { id: 'h1', first: 0, count: 3 },
  { id: 'h2', first: 4, count: 3 },
  { id: 'out', first: 8, count: 2 },
]
const PRESET_NAMES = ['chooses', 'atLeastTwo', 'allThree', 'odd']
const STEP_MS = 50
const INPUT_VARS = ['i1', 'i2', 'i3']
const WEIGHT_VARS = ['w1', 'w2', 'w3']
const WHITE = '#ffffff' // the hidden perceptrons' lines with colours on (green is the Output)

function fresh(targets, activation) {
  return { params: START, steps: 0, history: [lossOf(START, targets, activation)], stopped: null }
}

// Up to `most` steps. While Learn plays (`auto`), it stops when stopReason
// says so; a single Step always moves, unless no nudge helps at all or the
// numbers have exploded.
function advance(state, most, auto) {
  const { targets, rate, activation } = state
  let { params, steps } = state
  const history = [...state.history]
  let stopped = null
  for (let i = 0; i < most; i += 1) {
    const work = nextStep(params, targets, rate, activation)
    stopped = auto
      ? stopReason(params, targets, steps, work, activation)
      : stopReason(params, targets, steps, work, activation) === 'exploded'
        ? 'exploded'
        : work.every((w) => w.slope === 0)
          ? 'stuck'
          : null
    if (stopped) break
    params = work.map((w) => w.next)
    steps += 1
    history.push(lossOf(params, targets, activation))
    if (auto && stalled(history)) {
      stopped = 'stuck'
      break
    }
  }
  stopped ??= stopReason(params, targets, steps, null, activation)
  return { ...state, params, steps, history, stopped, running: state.running && !stopped }
}

function reducer(state, action) {
  switch (action.type) {
    case 'learn':
      return { ...state, running: true, stopped: null }
    case 'pause':
      return { ...state, running: false }
    case 'tick':
      return advance(state, 1, true)
    case 'finish':
      return advance(state, MAX_STEPS, true)
    case 'step':
      return advance(state, 1, false)
    case 'reset':
      return { ...state, ...fresh(state.targets, state.activation), running: false }
    case 'targets':
      return { ...state, targets: action.targets, steps: 0, history: [lossOf(state.params, action.targets, state.activation)], stopped: null }
    case 'param': {
      const params = state.params.map((value, k) => (k === action.index ? action.value : value))
      return { ...state, params, steps: 0, history: [lossOf(params, state.targets, state.activation)], stopped: null, running: false }
    }
    case 'rate':
      return { ...state, rate: action.rate }
    case 'activation':
      return { ...state, activation: action.activation, steps: 0, history: [lossOf(state.params, state.targets, action.activation)], stopped: null, running: false }
    default:
      return state
  }
}

export default function TruthTableLearner() {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const [state, dispatch] = useReducer(reducer, null, () => ({
    targets: PRESETS.chooses,
    rate: 5,
    activation: 'sigmoid',
    running: false,
    ...fresh(PRESETS.chooses, 'sigmoid'),
  }))
  const [row, setRow] = useState(2) // the row shown in the network and the working: 0 1 0, wrong at the start
  const [node, setNode] = useState('h1') // the perceptron whose numbers show
  const [param, setParam] = useState(0) // which of its numbers the step working shows (an index in PARAMS)
  const hints = useHints(HINTS['truth-learner'].parts)
  const [colourful] = useColourMapping()
  const { values: colours, variables } = useVariableColours()
  const [theme] = useState(() => {
    const root = getComputedStyle(document.documentElement)
    const read = (name, fallback) => root.getPropertyValue(name).trim() || fallback
    return { green: read('--nl-green', '#3dff8f'), red: read('--nl-red', '#ff6b6b'), dim: read('--nl-green-dim', '#1f8a4f'), bg: read('--nl-bg', '#020403') }
  })
  const text = (key, options) => t(`lessons.perceptron.learner.${key}`, options)

  // Learn: a step every 50 ms while it plays. With reduced motion, the end at once.
  useEffect(() => {
    if (!state.running) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dispatch({ type: 'finish' })
      return undefined
    }
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), STEP_MS)
    return () => window.clearInterval(timer)
  }, [state.running])

  // The page changed in place: re-sample it (debounced, so once learning settles).
  useEffect(() => {
    refresh()
  }, [state.params, state.targets, row, node, param, colourful, hints.current, refresh])

  const { activation } = state
  const results = ROWS.map((inputs, r) => {
    const net = run(state.params, inputs, activation)
    const output = net.out.output
    const shown = round(output, 2)
    const target = state.targets[r]
    return { inputs, net, target, shown, e: round(target - shown, 2), e2: (target - output) ** 2, right: (output > 0.5 ? 1 : 0) === target }
  })
  const loss = state.history.at(-1)
  const sum = round(loss * ROWS.length, 4)
  const right = results.filter((r) => r.right).length
  const chosen = results[row]
  const perceptron = PERCEPTRONS.find((p) => p.id === node)
  const work = nextStep(state.params, state.targets, state.rate, activation)[param]
  // A hidden total big enough that sigmoid's curve is flat there (with sigmoid only).
  const big = biggestTotal(state.params, activation)
  const bigNote = activation === 'sigmoid' && Math.abs(big.t) >= BIG_TOTAL
  const name = (id) => text(`names.${id}`)
  const symbol = PARAMS[param].name
  // The 8 cases as two squares, I1 = 0 and I1 = 1, with I2 up and I3 across.
  // In the square for I1 = i1, each hidden perceptron's line is where
  // W2 × I2 + W3 × I3 + (W1 × i1 + B) = 0: I1's part joins the bias.
  const p = state.params
  const lineColour = colourful ? WHITE : theme.green
  const hiddenLines = (i1) => [
    { id: 'h1', name: text('lineH1'), weights: [p[1], p[2]], bias: p[0] * i1 + p[3], colour: lineColour },
    { id: 'h2', name: text('lineH2'), weights: [p[5], p[6]], bias: p[4] * i1 + p[7], colour: lineColour, dashed: true },
  ]
  const caseLabels = { wantOn: text('wantOn'), wantOff: text('wantOff'), saysOn: text('saysOn') }

  const toggle = (r) => dispatch({ type: 'targets', targets: state.targets.map((value, i) => (i === r ? 1 - value : value)) })
  // Flipping input k of the chosen row: I1 is the row number's 4s, I2 its 2s, I3 its 1s.
  const flip = (k) => setRow((r) => r ^ (4 >> k))
  const answer = chosen.net.out.output > 0.5 ? 1 : 0
  const pick = (id) => {
    setNode(id)
    setParam(PERCEPTRONS.find((p) => p.id === id).first)
  }
  const status = state.running
    ? text('status.learning')
    : state.stopped
      ? text(`status.${state.stopped}`, { steps: state.steps, right, loss: show(loss, 4) })
      : text('status.ready')

  return (
    <figure className="learner" data-control="lessonWidgets" data-colours={colourful ? 'on' : 'off'} style={variables} {...hints.root}>
      <figcaption className="learner__caption">
        <span className="learner__title lesson-widget__title">{text('title')}</span>
        <span className="learner__hint">{text('hint')}</span>
      </figcaption>

      <div className="learner__top">
        <div className="learner__presets" role="group" aria-label={text('presets')} {...hints.part('table')}>
          {PRESET_NAMES.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={PRESETS[preset].every((value, i) => value === state.targets[i])}
              onClick={() => dispatch({ type: 'targets', targets: PRESETS[preset] })}
            >
              {text(`preset.${preset}`)}
            </button>
          ))}
        </div>
        <div className="widget-tools">
          <HintButton hints={hints} />
          <ColourButton className="learner__colours" />
        </div>
      </div>
      <div className="learner__activation" role="group" aria-label={text('activation')} {...hints.part('activation')}>
        <span className="learner__activation-name" aria-hidden="true">
          {text('activation')}
        </span>
        {ACTIVATIONS.map((name) => (
          <button key={name} type="button" aria-pressed={activation === name} onClick={() => dispatch({ type: 'activation', activation: name })}>
            {text(`activations.${name}`)}
          </button>
        ))}
      </div>

      <div className="learner__body">
        <div className="learner__main">
          <table className="learner__table" {...hints.part('table')}>
            <thead>
              <tr>
                {INPUT_VARS.map((v, i) => (
                  <th key={v} scope="col" data-var={v}>
                    I{i + 1}
                  </th>
                ))}
                <th scope="col">{text('target')}</th>
                <th scope="col" data-var="o">
                  {text('output')}
                </th>
                <th scope="col">E²</th>
                <th scope="col">
                  <span className="learner__hidden">{text('right')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={r.inputs.join('')} data-chosen={i === row || undefined} onClick={() => setRow(i)}>
                  {r.inputs.map((value, k) => (
                    <td key={k} data-var={INPUT_VARS[k]}>
                      {value}
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="learner__target"
                      aria-pressed={r.target === 1}
                      aria-label={text('targetLabel', { row: r.inputs.join(' '), value: r.target })}
                      onFocus={() => setRow(i)}
                      onClick={(event) => {
                        event.stopPropagation()
                        setRow(i)
                        toggle(i)
                      }}
                    >
                      {r.target}
                    </button>
                  </td>
                  <td data-var="o">{show(r.net.out.output, 2)}</td>
                  <td>{show(r.e2, 2)}</td>
                  <td className="learner__mark" data-right={r.right || undefined} style={{ color: r.right ? theme.green : theme.red }}>
                    {r.right ? '✓' : '✗'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>{text('sum')}</td>
                <td colSpan={2}>{trim(sum)}</td>
              </tr>
            </tfoot>
          </table>

          <div className="learner__controls" {...hints.part('controls')}>
            <button type="button" className="nl-button nl-button--primary learner__learn" onClick={() => dispatch({ type: state.running ? 'pause' : 'learn' })}>
              {state.running ? text('pause') : text('learn')}
            </button>
            <button type="button" className="nl-button learner__step" disabled={state.running} onClick={() => dispatch({ type: 'step' })}>
              {text('step')}
            </button>
            <button type="button" className="nl-button learner__reset" onClick={() => dispatch({ type: 'reset' })}>
              {text('reset')}
            </button>
          </div>
          <label className="learner__slider learner__rate" {...hints.part('rate')}>
            <span>{text('rate')}</span>
            <span className="learner__slider-value">{state.rate}</span>
            <input type="range" min="1" max="10" step="1" value={state.rate} onChange={(event) => dispatch({ type: 'rate', rate: Number(event.target.value) })} />
          </label>

          <div className="learner__progress" aria-live="polite" {...hints.part('progress')}>
            <span className="learner__count">{text('stepCount', { number: state.steps })}</span>
            <span className="learner__loss-now">
              {text('loss')} {show(loss, 4)}
            </span>
            <span className="learner__right" data-solved={right === ROWS.length || undefined}>
              {text('rightCount', { right })}
            </span>
          </div>
          <LossChart history={state.history} theme={theme} label={text('lossChart')} hint={hints.part('progress')} />
          <section className="learner__cases" aria-label={text('cases')} {...hints.part('cases')}>
            <p className="learner__heading">{text('cases')}</p>
            <div className="learner__squares">
              {[0, 1].map((i1) => (
                <CaseChart
                  key={i1}
                  className="learner__square"
                  title={<span data-var="i1">I1 = {i1}</span>}
                  axes={['i2', 'i3']}
                  results={results
                    .filter((r) => r.inputs[0] === i1)
                    .map((r) => ({ inputs: r.inputs.slice(1), name: `(${r.inputs.join(', ')})`, want: r.target, got: r.net.out.output > 0.5 ? 1 : 0 }))}
                  ring={chosen.inputs[0] === i1 ? chosen.inputs.slice(1) : null}
                  lines={hiddenLines(i1)}
                  region={(up, across) => run(state.params, [i1, up, across], activation).out.output > 0.5}
                  theme={{ ...theme, right: theme.green, wrong: theme.red }}
                  labels={{ ...caseLabels, chart: text('casesChart', { value: i1 }) }}
                  legend={false}
                />
              ))}
            </div>
            <CaseLegend lines={hiddenLines(0)} labels={caseLabels} />
          </section>
          <p className="learner__status" {...hints.part('progress')}>
            {status}
          </p>
        </div>

        <div className="learner__side">
          <section className="learner__test" aria-label={text('test')} {...hints.part('test')}>
            <p className="learner__heading">{text('test')}</p>
            <p className="learner__test-hint">{text('testHint')}</p>
            <div className="learner__switches">
              {chosen.inputs.map((value, k) => (
                <button
                  key={k}
                  type="button"
                  className="learner__switch"
                  data-var={INPUT_VARS[k]}
                  aria-pressed={value === 1}
                  aria-label={text('switchLabel', { number: k + 1, value })}
                  onClick={() => flip(k)}
                >
                  I{k + 1} = {value}
                </button>
              ))}
            </div>
            <p className="learner__answer" aria-live="polite">
              <span data-var="o">{text(answer ? 'answerAbove' : 'answerBelow', { output: show(chosen.net.out.output, 2) })}</span>{' '}
              <span className="learner__says" data-right={chosen.right || undefined} style={{ color: chosen.right ? theme.green : theme.red }}>
                {text('tableSays', { target: chosen.target })} {chosen.right ? '✓' : '✗'}
              </span>
            </p>
          </section>
          <Network
            inputs={chosen.inputs}
            net={chosen.net}
            params={state.params}
            node={node}
            onPick={pick}
            colourful={colourful}
            colours={colours}
            theme={theme}
            name={name}
            label={text('network')}
            hint={hints.part('network')}
          />
          <p className="learner__tap" {...hints.part('network')}>
            {text('tap')}
          </p>
          {bigNote && (
            <div className="learner__note" role="note">
              <p>{text('noteBig', { name: name(big.node), total: signed(round(big.t, 1)), row: ROWS[big.row].join(' ') })}</p>
              <Maths formula="T → sigmoid → Output" rows={[[name(big.node), `${signed(round(big.t, 1))} → sigmoid → ${show(sigmoid(big.t), 2)}`]]} legend={text('noteBigLegend')} />
            </div>
          )}
          {activation === 'none' && (
            <div className="learner__note learner__note--none" role="note">
              <p>{text('noteNone')}</p>
            </div>
          )}
          <fieldset className="learner__weights" {...hints.part('weights')}>
            <legend>{text('weightsOf', { name: name(node) })}</legend>
            {Array.from({ length: perceptron.count + 1 }, (_, j) => {
              const index = perceptron.first + j
              const bias = j === perceptron.count
              return (
                <label key={index} className="learner__slider" data-var={bias ? 'b' : WEIGHT_VARS[j]}>
                  <span>{bias ? text('bias') : text('weight', { number: j + 1 })}</span>
                  <span className="learner__slider-value">{signed(state.params[index])}</span>
                  <input
                    type="range"
                    min="-10"
                    max="10"
                    step="0.1"
                    value={state.params[index]}
                    onChange={(event) => dispatch({ type: 'param', index, value: round(Number(event.target.value), 1) })}
                  />
                </label>
              )
            })}
          </fieldset>
        </div>
      </div>

      <div className="learner__working" {...hints.part('working')}>
        <p className="learner__heading">{text('lossTitle')}</p>
        <Maths
          formula="E = Target − Output"
          rows={[[text('row', { row: chosen.inputs.join(' ') }), `${signed(chosen.e)} = ${chosen.target} − ${show(chosen.shown, 2)}`]]}
          legend={text('legendError')}
        />
        <Maths formula="Loss = Sum ÷ Rows" rows={[['', `${show(loss, 4)} = ${trim(sum)} ÷ ${ROWS.length}`]]} legend={text('legendLoss', { done: DONE_LOSS })} />

        <p className="learner__heading">{text('stepTitle', { name: name(node), param: symbol })}</p>
        <div className="learner__params" role="group" aria-label={text('pick')}>
          {Array.from({ length: perceptron.count + 1 }, (_, j) => {
            const index = perceptron.first + j
            return (
              <button key={index} type="button" aria-pressed={param === index} data-var={j === perceptron.count ? 'b' : WEIGHT_VARS[j]} onClick={() => setParam(index)}>
                {PARAMS[index].name}
              </button>
            )
          })}
        </div>
        <Maths formula="Slope = ( L′ − L ) ÷ 0.1" rows={[[name(node), `${signed(work.slope, 3)} = ( ${show(work.after, 4)} − ${show(work.loss, 4)} ) ÷ 0.1`]]} />
        <Maths
          formula={`${symbol}′ = ${symbol} − R × Slope`}
          rows={[[name(node), `${signed(work.next)} = ${signed(work.before)} − ${state.rate} × ${bracket(work.slope)}`]]}
          legend={text('legendStep')}
        />
      </div>
      <HintCard hints={hints} base={HINTS['truth-learner'].base} />
    </figure>
  )
}

// The three perceptrons as a drawing, for the chosen row: the inputs, H1 and
// H2, then the output, each with its total and answer. A line is thicker for a
// bigger weight; green if positive, red if negative, or with colours on, its
// weight's colour (dashed when negative). Bright lines carry a big number.
const INPUT_AT = [
  [9, 17],
  [9, 50],
  [9, 83],
]
const HIDDEN_AT = [
  [49, 27],
  [49, 73],
]
const OUT_AT = [87, 50]

function Network({ inputs, net, params, node, onPick, colourful, colours, theme, name, label, hint }) {
  const lines = []
  ;[0, 1].forEach((h) => {
    inputs.forEach((value, k) => lines.push({ from: INPUT_AT[k], to: HIDDEN_AT[h], weight: params[h * 4 + k], k, signal: value }))
  })
  ;[net.h1.output, net.h2.output].forEach((value, k) => lines.push({ from: HIDDEN_AT[k], to: OUT_AT, weight: params[8 + k], k, signal: value }))

  const perceptron = (id, at, result) => (
    <button
      key={id}
      type="button"
      className="learner__node learner__node--perceptron"
      aria-pressed={node === id}
      style={{ left: `${at[0]}%`, top: `${at[1]}%` }}
      onClick={() => onPick(id)}
    >
      <span className="learner__node-name">{name(id)}</span>
      <span className="learner__node-total" data-var="t">
        T = {signed(round(result.t, 2))}
      </span>
      <span className="learner__node-value" data-var="o">
        {show(result.output, 2)}
      </span>
    </button>
  )

  return (
    <div className="learner__network" role="group" aria-label={label} {...hint}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {lines.map((line, i) => (
          <line
            key={i}
            x1={line.from[0]}
            y1={line.from[1]}
            x2={line.to[0]}
            y2={line.to[1]}
            stroke={colourful ? colours[WEIGHT_VARS[line.k]] : line.weight < 0 ? theme.red : theme.green}
            strokeOpacity={0.2 + 0.75 * line.signal}
            strokeWidth={1 + Math.min(Math.abs(line.weight), 6) * 0.5}
            strokeDasharray={colourful && line.weight < 0 ? '5 4' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {inputs.map((value, k) => (
        <span
          key={k}
          className="learner__node learner__node--input"
          data-var={INPUT_VARS[k]}
          data-on={value === 1 || undefined}
          style={{ left: `${INPUT_AT[k][0]}%`, top: `${INPUT_AT[k][1]}%` }}
        >
          <span className="learner__node-name">I{k + 1}</span>
          <span className="learner__node-value">{value}</span>
        </span>
      ))}
      {perceptron('h1', HIDDEN_AT[0], net.h1)}
      {perceptron('h2', HIDDEN_AT[1], net.h2)}
      {perceptron('out', OUT_AT, net.out)}
    </div>
  )
}

// The loss after each step since the last change, falling as it learns. The
// dashed line is 0.02: under it, with every row right, the table is learned.
function LossChart({ history, theme, label, hint }) {
  const top = Math.max(0.3, ...history.filter(Number.isFinite))
  const last = Math.max(history.length - 1, 1)
  const every = Math.ceil(history.length / 200) // at most about 200 points
  const points = history
    .map((value, i) => [i, Number.isFinite(value) ? value : top])
    .filter(([i]) => i % every === 0 || i === history.length - 1)
    .map(([i, value]) => `${(8 + (i / last) * 184).toFixed(1)},${(56 - (value / top) * 48).toFixed(1)}`)
  const done = 56 - (DONE_LOSS / top) * 48
  return (
    <div className="learner__loss" role="img" aria-label={label} {...hint}>
      <svg viewBox="0 0 200 64" aria-hidden="true">
        <rect x="0.5" y="0.5" width="199" height="63" rx="4" fill="none" stroke={theme.dim} strokeOpacity="0.6" />
        <line x1="8" y1={done} x2="192" y2={done} stroke={theme.dim} strokeDasharray="3 3" />
        {points.length > 1 ? (
          <polyline points={points.join(' ')} fill="none" stroke={theme.green} strokeWidth="1.8" strokeLinejoin="round" />
        ) : (
          <circle cx="8" cy={points[0].split(',')[1]} r="2" fill={theme.green} />
        )}
      </svg>
    </div>
  )
}

// Up to 3 decimal places, no trailing zeros, with a real minus sign: "−0.9", "0.505".
function signed(value, places = 3) {
  return huge(value) ? show(value) : String(round(value, places)).replace('-', '−')
}

// A number to 4 decimal places at most, no trailing zeros: "2.18".
function trim(value) {
  return huge(value) ? show(value) : String(round(value, 4))
}

// Once the numbers have exploded they're too long to read, so they're shown
// like "8.2×10²⁰", with no spaces, so a calculation keeps one term per symbol.
const huge = (value) => !Number.isFinite(value) || Math.abs(value) >= 1e5
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** A number with `places` decimals and a real minus sign, or "8.2×10²⁰" once it's huge. */
function show(value, places = 2) {
  if (!Number.isFinite(value)) return '∞'
  if (!huge(value)) return value.toFixed(places).replace('-', '−')
  const power = Math.floor(Math.log10(Math.abs(value)))
  const raised = Array.from(String(power), (digit) => (digit === '-' ? '⁻' : SUPERSCRIPT[digit])).join('')
  return `${(value / 10 ** power).toFixed(1)}×10${raised}`.replace('-', '−')
}

// A negative number in brackets, as in "5 × (−0.021)".
function bracket(value) {
  return value < 0 ? `(${signed(value)})` : signed(value)
}
