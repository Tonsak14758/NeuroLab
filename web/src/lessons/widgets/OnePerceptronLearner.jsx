import { useEffect, useId, useReducer, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../../denoise/context.js'
import ColourButton from '../ColourButton.jsx'
import { useColourMapping, useVariableColours, withVariables } from '../colours.js'
import Maths from '../Maths.jsx'
import HintButton from '../hints/HintButton.jsx'
import HintCard from '../hints/HintCard.jsx'
import { HINTS } from '../hints/hints.js'
import { useHints } from '../hints/useHints.js'
import CaseChart from './CaseChart.jsx'
import { CASES, MAX_ROUNDS, PRESETS, RATE, START, START_ROW, answers, canSplit, check, learnOne, round } from './onePerceptron.js'
import './OnePerceptronLearner.css'

// Lesson 1, Learning: "One perceptron learns by itself". On the earlier pages
// the learner played the machine, moving the weights and bias by hand. Here
// they only give the examples: the inputs and the right answer (each row's
// Target, or a ready-made table). One perceptron with two inputs then moves
// its own weights and bias by the perceptron learning rule (onePerceptron.js).
//   Learn  checks one row about every 0.4 s, until a whole round of four rows
//          has no mistakes, or 20 rounds pass (XOR: one line can't split it;
//          or the weights were set far off by hand). After a stop, Learn or
//          Step starts a new count from the numbers it has now.
//   Step   checks one row, then moves on to the next (after 1 1 comes 0 0).
//   Reset  goes back to 0, 0, 0 and the row 1 1.
// The weight bars (W1, W2, B) move as it learns, each showing how much the last
// check changed it ("+0.1"); the learner can also set them, and the learning
// rate R, by hand, which starts the round count again. A note under the rate
// says that from 0, 0, 0 it only makes the numbers bigger. With reduced
// motion, Learn shows the end at once.
//
// One chosen row, as in the 3-to-1 (the user asked for it): the row it checks
// next. "Test it"'s switches are that row, so flipping one chooses a row, and
// tapping a row in the table chooses it too. The table marks it (▸), the
// network drawing and the chart's ring show it, and the working checks it;
// Step checks it. During Learn the switches follow the row being checked.
// Choosing a row stops Learn and starts the current round again from there.
// It starts on 1 1, the row AND gets wrong at first, so the first Step
// already moves the weights.
//
// The parts sit where the 3-to-1's do (TruthTableLearner.jsx): on the left the
// table, the buttons, the rate, the progress, the chart of the cases (where
// the 3-to-1 has its loss chart) and the status; on the right "Test it", the
// network and the weight bars. "Test it" has the two switches, the sum with
// the numbers it has now, and whether its Output is what the table wants.
//
// With colour mapping on (../colours.js), I1, I2, W1, W2, B, T and the Output
// have their colours. The SVG colours are real values, because the intro
// copies SVG as an image; every label is HTML.
const PRESET_NAMES = ['and', 'or', 'onlyI1', 'xor']
const STEP_MS = 400
const INPUT_VARS = ['i1', 'i2']
const WEIGHT_VARS = ['w1', 'w2']
const PARAM_VARS = ['w1', 'w2', 'b']
const WHITE = '#ffffff'
const LIMIT = 3 // the weight bars run from −3 to 3

// A new count, from the row chosen now.
function counts() {
  return { round: 1, inRound: 0, mistakes: 0, checks: 0, stopped: null, changes: null }
}

function reducer(state, action) {
  switch (action.type) {
    case 'learn':
      // After a stop, Learn starts a new count from the numbers it has now.
      return { ...state, ...(state.stopped ? counts() : {}), running: true }
    case 'pause':
      return { ...state, running: false }
    case 'tick':
    case 'step': {
      const from = state.stopped ? { ...state, ...counts() } : state
      const next = learnOne(from, state.targets)
      return { ...next, running: state.running && action.type === 'tick' && !next.stopped }
    }
    case 'finish': {
      let next = { ...state, stopped: null }
      do {
        next = learnOne(next, state.targets)
      } while (!next.stopped)
      return { ...next, running: false }
    }
    case 'reset':
      return { ...state, params: START, row: START_ROW, ...counts(), running: false }
    case 'choose':
      // A row chosen by hand: the current round starts again from it.
      return { ...state, row: action.row, inRound: 0, mistakes: 0, running: false }
    case 'targets':
      return { ...state, targets: action.targets, ...counts() }
    case 'param':
      return { ...state, params: state.params.map((value, k) => (k === action.index ? action.value : value)), ...counts(), running: false }
    case 'rate':
      return { ...state, rate: action.rate }
    default:
      return state
  }
}

export default function OnePerceptronLearner() {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const [state, dispatch] = useReducer(reducer, null, () => ({ targets: PRESETS.and, params: START, row: START_ROW, rate: RATE, running: false, ...counts() }))
  const rateNote = useId()
  const hints = useHints(HINTS['one-learner'].parts)
  const [colourful] = useColourMapping()
  const { values: colours, variables } = useVariableColours()
  const [theme] = useState(() => {
    const root = getComputedStyle(document.documentElement)
    const read = (name, fallback) => root.getPropertyValue(name).trim() || fallback
    return { green: read('--nl-green', '#3dff8f'), red: read('--nl-red', '#ff6b6b'), dim: read('--nl-green-dim', '#1f8a4f'), bg: read('--nl-bg', '#020403') }
  })
  const text = (key, options) => t(`lessons.perceptron.solo.${key}`, options)

  // Learn: a row every 0.4 s while it plays. With reduced motion, the end at once.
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
  }, [state.params, state.targets, state.row, state.rate, colourful, hints.current, refresh])

  const { rate } = state
  const [w1, w2, b] = state.params
  const got = answers(state.params)
  const right = got.filter((answer, i) => answer === state.targets[i]).length
  const inputs = CASES[state.row]
  const target = state.targets[state.row]
  const work = check(state.params, inputs, target, rate)
  const rowName = inputs.join(' ')
  const testRight = work.output === target
  // Flipping input k of the chosen row: I1 is the row number's 2s, I2 its 1s (CASES order: 00, 01, 10, 11).
  const flip = (k) => dispatch({ type: 'choose', row: state.row ^ (2 >> k) })
  // 20 rounds with mistakes: one line can't split the table (XOR), or it can and
  // the weights started far off (set by hand, with a small learning rate).
  const stopped = state.stopped === 'tooLong' && canSplit(state.targets) ? 'notYet' : state.stopped
  const status = state.running
    ? text('status.learning', { round: state.round })
    : stopped
      ? text(`status.${stopped}`, { round: state.round, checks: state.checks, rounds: MAX_ROUNDS })
      : text('status.ready')

  return (
    <figure className="solo" data-control="lessonWidgets" data-colours={colourful ? 'on' : 'off'} style={variables} {...hints.root}>
      <figcaption className="solo__caption">
        <span className="solo__title lesson-widget__title">{text('title')}</span>
        <span className="solo__intro">{text('intro')}</span>
      </figcaption>

      <div className="solo__top">
        <div className="solo__presets" role="group" aria-label={text('presets')} {...hints.part('table')}>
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
          <ColourButton className="solo__colours" />
        </div>
      </div>

      <div className="solo__body">
        <div className="solo__main">
          <table className="solo__table" {...hints.part('table')}>
            <thead>
              <tr>
                <th scope="col">
                  <span className="solo__hidden">{text('next')}</span>
                </th>
                {INPUT_VARS.map((v, i) => (
                  <th key={v} scope="col" data-var={v}>
                    I{i + 1}
                  </th>
                ))}
                <th scope="col">{text('target')}</th>
                <th scope="col" data-var="o">
                  {text('output')}
                </th>
                <th scope="col">
                  <span className="solo__hidden">{text('right')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {CASES.map((row, i) => {
                const ok = got[i] === state.targets[i]
                return (
                  <tr key={row.join('')} data-next={i === state.row || undefined} onClick={() => dispatch({ type: 'choose', row: i })}>
                    <td className="solo__pointer" aria-hidden="true">
                      {i === state.row ? '▸' : ''}
                    </td>
                    {row.map((value, k) => (
                      <td key={k} data-var={INPUT_VARS[k]}>
                        {value}
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="solo__target"
                        aria-pressed={state.targets[i] === 1}
                        aria-label={text('targetLabel', { row: row.join(' '), value: state.targets[i] })}
                        onClick={() => dispatch({ type: 'targets', targets: state.targets.map((value, j) => (j === i ? 1 - value : value)) })}
                      >
                        {state.targets[i]}
                      </button>
                    </td>
                    <td data-var="o">{got[i]}</td>
                    <td className="solo__mark" data-right={ok || undefined} style={{ color: ok ? theme.green : theme.red }}>
                      {ok ? '✓' : '✗'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div className="solo__controls" {...hints.part('controls')}>
            <button type="button" className="nl-button nl-button--primary solo__learn" onClick={() => dispatch({ type: state.running ? 'pause' : 'learn' })}>
              {state.running ? text('pause') : text('learn')}
            </button>
            <button type="button" className="nl-button solo__step" disabled={state.running} onClick={() => dispatch({ type: 'step' })}>
              {text('step')}
            </button>
            <button type="button" className="nl-button solo__reset" onClick={() => dispatch({ type: 'reset' })}>
              {text('reset')}
            </button>
          </div>
          <label className="solo__slider solo__rate" {...hints.part('rate')}>
            <span>{text('rate')}</span>
            <span className="solo__slider-value">{num(rate)}</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={rate}
              aria-describedby={rateNote}
              onChange={(event) => dispatch({ type: 'rate', rate: round(Number(event.target.value), 1) })}
            />
          </label>
          <p id={rateNote} className="solo__rate-note" {...hints.part('rate')}>
            {text('rateNote')}
          </p>
          <p className="solo__progress" aria-live="polite" {...hints.part('progress')}>
            <span className="solo__round">{text('roundCount', { round: state.round })}</span>
            <span className="solo__checking">{text('checking', { row: rowName })}</span>
            <span className="solo__right" data-solved={right === CASES.length || undefined}>
              {text('rightCount', { right })}
            </span>
          </p>
          <CaseChart
            className="solo__chart"
            results={CASES.map((row, i) => ({ inputs: row, want: state.targets[i], got: got[i] }))}
            ring={inputs}
            lines={[{ id: 'one', name: text('line'), weights: [w1, w2], bias: b, colour: colourful ? WHITE : theme.green }]}
            theme={{ ...theme, right: theme.green, wrong: theme.red }}
            labels={{ chart: text('chart'), wantOn: text('wantOn'), wantOff: text('wantOff'), saysOn: text('saysOn') }}
            hint={hints.part('chart')}
          />
          <p className="solo__status" {...hints.part('progress')}>
            {status}
          </p>
        </div>

        <div className="solo__side">
          <section className="solo__test" aria-label={text('test')} {...hints.part('test')}>
            <p className="solo__heading">{text('test')}</p>
            <p className="solo__test-hint">{text('testHint')}</p>
            <div className="solo__switches">
              {inputs.map((value, k) => (
                <button
                  key={k}
                  type="button"
                  className="solo__switch"
                  data-var={INPUT_VARS[k]}
                  aria-pressed={value === 1}
                  aria-label={text('switchLabel', { number: k + 1, value })}
                  onClick={() => flip(k)}
                >
                  I{k + 1} = {value}
                </button>
              ))}
            </div>
            <Maths
              formula="I1 × W1 + I2 × W2 + B = T → Output"
              rows={[['', `${inputs[0]} × ${bracket(w1)} + ${inputs[1]} × ${bracket(w2)} + ${bracket(b)} = ${num(work.t)} → ${work.output}`]]}
              legend={text('legendTotal')}
            />
            <p className="solo__answer" aria-live="polite">
              {withVariables(text(work.output ? 'answerAbove' : 'answerBelow', { total: num(work.t) }))}{' '}
              <span className="solo__says" data-right={testRight || undefined} style={{ color: testRight ? theme.green : theme.red }}>
                {text('tableSays', { target })} {testRight ? '✓' : '✗'}
              </span>
            </p>
          </section>
          <Network inputs={inputs} params={state.params} work={work} colourful={colourful} colours={colours} theme={theme} text={text} hint={hints.part('network')} />
          <fieldset className="solo__weights" {...hints.part('weights')}>
            <legend>{text('weights')}</legend>
            {state.params.map((value, k) => {
              const change = state.changes?.[k] ?? 0
              return (
                <label key={k} className="solo__slider" data-var={PARAM_VARS[k]}>
                  <span>{k < 2 ? text('weight', { number: k + 1 }) : text('bias')}</span>
                  <span className="solo__slider-value">
                    {num(value)}
                    {change !== 0 && (
                      <span className="solo__change" data-up={change > 0 || undefined} style={{ color: change > 0 ? theme.green : theme.red }}>
                        {change > 0 ? '▲ +' : '▼ '}
                        {num(change)}
                      </span>
                    )}
                  </span>
                  <input
                    type="range"
                    min={-LIMIT}
                    max={LIMIT}
                    step="0.1"
                    value={Math.max(-LIMIT, Math.min(LIMIT, value))}
                    onChange={(event) => dispatch({ type: 'param', index: k, value: round(Number(event.target.value), 1) })}
                  />
                </label>
              )
            })}
          </fieldset>
        </div>
      </div>

      <div className="solo__working" {...hints.part('working')}>
        <p className="solo__heading">{text('workingTitle', { row: rowName })}</p>
        <Maths
          formula="I1 × W1 + I2 × W2 + B = T → Output"
          rows={[[text('row', { row: rowName }), `${inputs[0]} × ${bracket(w1)} + ${inputs[1]} × ${bracket(w2)} + ${bracket(b)} = ${num(work.t)} → ${work.output}`]]}
          legend={text('legendTotal')}
        />
        <Maths formula="E = Target − Output" rows={[['', `${num(work.e)} = ${target} − ${work.output}`]]} legend={text('legendError')} />
        <Maths formula="W1′ = W1 + R × E × I1" rows={[['', `${num(work.next[0])} = ${num(w1)} + ${num(rate)} × ${bracket(work.e)} × ${inputs[0]}`]]} />
        <Maths formula="W2′ = W2 + R × E × I2" rows={[['', `${num(work.next[1])} = ${num(w2)} + ${num(rate)} × ${bracket(work.e)} × ${inputs[1]}`]]} />
        <Maths formula="B′ = B + R × E" rows={[['', `${num(work.next[2])} = ${num(b)} + ${num(rate)} × ${bracket(work.e)}`]]} legend={text('legendRule')} />
      </div>
      <HintCard hints={hints} base={HINTS['one-learner'].base} />
    </figure>
  )
}

// The perceptron for the row it will check next: the two inputs, a line for
// each weight (thicker for a bigger weight; green if positive, red if
// negative, faint and dotted at 0; or with colours on, its weight's colour,
// dashed when negative), the perceptron with its bias and total, and the Output.
function Network({ inputs, params, work, colourful, colours, theme, text, hint }) {
  const [w1, w2, b] = params
  const line = (weight, k, from) => (
    <line
      key={k}
      x1={from[0]}
      y1={from[1]}
      x2="55"
      y2="50"
      stroke={colourful ? colours[WEIGHT_VARS[k]] : weight < 0 ? theme.red : theme.green}
      strokeOpacity={inputs[k] ? 0.95 : 0.3}
      strokeWidth={1.5 + Math.min(Math.abs(weight), 1) * 5}
      strokeDasharray={weight === 0 ? '2 4' : colourful && weight < 0 ? '6 4' : undefined}
      vectorEffect="non-scaling-stroke"
    />
  )
  return (
    <div className="solo__network" role="group" aria-label={text('network')} {...hint}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {line(w1, 0, [10, 25])}
        {line(w2, 1, [10, 75])}
        <line x1="55" y1="50" x2="88" y2="50" stroke={colourful ? colours.o : theme.green} strokeOpacity={work.output ? 0.95 : 0.3} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      {inputs.map((value, k) => (
        <span key={k} className="solo__node solo__node--input" data-var={INPUT_VARS[k]} data-on={value === 1 || undefined} style={{ left: '10%', top: k ? '75%' : '25%' }}>
          <span className="solo__node-name">I{k + 1}</span>
          <span className="solo__node-value">{value}</span>
        </span>
      ))}
      <span className="solo__weight" data-var="w1" style={{ left: '33%', top: '28%' }}>
        W1 = {num(w1)}
      </span>
      <span className="solo__weight" data-var="w2" style={{ left: '33%', top: '72%' }}>
        W2 = {num(w2)}
      </span>
      <span className="solo__node solo__node--perceptron" style={{ left: '55%', top: '50%' }}>
        <span className="solo__node-bias" data-var="b">
          B = {num(b)}
        </span>
        <span className="solo__node-total" data-var="t">
          T = {num(work.t)}
        </span>
      </span>
      <span className="solo__node solo__node--output" data-var="o" data-on={work.output === 1 || undefined} style={{ left: '88%', top: '50%' }}>
        <span className="solo__node-name">{text('output')}</span>
        <span className="solo__node-value">{work.output}</span>
      </span>
    </div>
  )
}

// A tenth or two, with a real minus sign and no trailing zeros: "−0.1", "0.2", "0".
function num(value) {
  return String(round(value)).replace('-', '−')
}

// A negative number in brackets, as in "+ (−0.1)".
function bracket(value) {
  return value < 0 ? `(${num(value)})` : num(value)
}
