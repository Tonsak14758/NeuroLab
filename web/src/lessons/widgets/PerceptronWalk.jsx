import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDenoise } from '../../denoise/context.js'
import ColourButton from '../ColourButton.jsx'
import { useColourMapping, useVariableColours, withVariables } from '../colours.js'
import HintButton from '../hints/HintButton.jsx'
import HintCard from '../hints/HintCard.jsx'
import { HINTS } from '../hints/hints.js'
import { useHints } from '../hints/useHints.js'
import './PerceptronWalk.css'

// Lesson 1's example, live: should I go for a walk? Switch the two inputs on
// and off (and, under "Change the weights and bias", move the numbers) to see
// the weighted sum, the answer, and where the total sits against 0.
//
// Two ways to name things, switched at the top right:
//   specific  the example's words: Sunny, Free time, go for a walk
//   general   the perceptron's own terms: Input 1 (I1), Weight 1 (W1), Bias (B),
//             Total (T) and Output, with each weight named on its line
// The formula T = I1 × W1 + I2 × W2 + B shows in both, symbols above numbers.
// The output is always written "Output", never "O", which is easy to mistake for 0.
//
// The palette button under the switch turns on colour mapping (colours.js):
// each variable gets its own colour, used both in the formula and on its part
// of the diagram. It's one setting for every diagram and calculation.
const EXAMPLE = { sunny: 0.6, free: 0.4, bias: -0.5 }
const INPUTS = [
  { id: 'sunny', number: 1, input: 'i1', weight: 'w1' },
  { id: 'free', number: 2, input: 'i2', weight: 'w2' },
]
const LINE_RANGE = 1.5 // the number line runs from −1.5 to 1.5

export default function PerceptronWalk() {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const [inputs, setInputs] = useState({ sunny: 1, free: 1 })
  const [weights, setWeights] = useState(EXAMPLE)
  const [general, setGeneral] = useState(false)
  const hints = useHints(HINTS['perceptron-walk'].parts)
  const [colourful] = useColourMapping()
  // The intro copies the diagram's lines and icons as images, so their colours
  // must be real values; the rest of the widget uses the CSS variables.
  const { values: colours, variables } = useVariableColours()
  const [theme] = useState(() => {
    const root = getComputedStyle(document.documentElement)
    return { plus: colours.o, minus: root.getPropertyValue('--nl-red').trim(), colours, variables }
  })
  const text = (key, options) => t(`lessons.perceptron.walk.${key}`, options)

  const total = Math.round((inputs.sunny * weights.sunny + inputs.free * weights.free + weights.bias) * 10) / 10
  const answer = total > 0 ? 1 : 0
  const marker = ((Math.min(LINE_RANGE, Math.max(-LINE_RANGE, total)) + LINE_RANGE) / (2 * LINE_RANGE)) * 100

  // Each formula term: its variable (for colour), symbol, and this moment's number.
  const formula = [
    ['i1', 'I1', String(inputs.sunny)],
    [null, '×', '×'],
    ['w1', 'W1', term(weights.sunny)],
    [null, '+', '+'],
    ['i2', 'I2', String(inputs.free)],
    [null, '×', '×'],
    ['w2', 'W2', term(weights.free)],
    [null, '+', '+'],
    ['b', 'B', term(weights.bias)],
    [null, '=', '='],
    ['t', 'T', number(total)],
  ]
  const rule = general ? (answer ? 'aboveGeneral' : 'notAboveGeneral') : answer ? 'above' : 'notAbove'
  const sliders = [
    ['sunny', 'w1', general ? `${text('weight1')} (W1)` : text('weightSunny')],
    ['free', 'w2', general ? `${text('weight2')} (W2)` : text('weightFree')],
    ['bias', 'b', general ? `${text('biasSlider')} (B)` : text('biasSlider')],
  ]

  // The page changed in place: re-sample it (debounced), so a dissolve starts from what's shown.
  useEffect(() => {
    refresh()
  }, [inputs, weights, general, colourful, hints.current, refresh])

  // A line's colour: its weight's colour when mapping, else green (red if negative).
  // With colours on, a negative weight is shown by dashes instead of red.
  const link = ({ id, weight }) => {
    const value = weights[id]
    const negative = value < 0
    return {
      stroke: 'currentColor',
      strokeWidth: 1.5 + 5 * Math.abs(value),
      strokeOpacity: inputs[id] ? 0.95 : 0.2,
      strokeDasharray: value === 0 ? '2 4' : colourful && negative ? '7 4' : undefined,
      vectorEffect: 'non-scaling-stroke',
      style: { color: colourful ? theme.colours[weight] : negative ? theme.minus : theme.plus },
    }
  }

  // On the lines: "× 0.6" for the example; "Weight 1" above "W1 = 0.6" in general terms.
  const weightLabels = INPUTS.map(({ id, number: n, weight }) => (
    <span key={id} className={`walk__weight walk__weight--${id}`} data-var={weight}>
      {general ? (
        <>
          <span className="walk__weight-name">{text(`weight${n}`)}</span>
          <span>
            W{n} = {number(weights[id])}
          </span>
        </>
      ) : (
        `× ${number(weights[id])}`
      )}
    </span>
  ))

  return (
    <figure
      className="walk"
      data-control="lessonWidgets"
      data-terms={general ? 'general' : 'specific'}
      data-colours={colourful ? 'on' : 'off'}
      style={theme.variables}
      {...hints.root}
    >
      <figcaption className="walk__caption">
        <span className="walk__heading">
          <span className="walk__title lesson-widget__title">{text('title')}</span>
          <span className="walk__hint">{text(general ? 'hintGeneral' : 'hint')}</span>
        </span>
        <span className="walk__controls" {...hints.part('controls')}>
          <span className="walk__terms" role="group" aria-label={text('terms')}>
            <button type="button" aria-pressed={!general} onClick={() => setGeneral(false)}>
              {text('specific')}
            </button>
            <button type="button" aria-pressed={general} onClick={() => setGeneral(true)}>
              {text('general')}
            </button>
          </span>
          <span className="widget-tools">
            <HintButton hints={hints} />
            <ColourButton className="walk__colours" />
          </span>
        </span>
      </figcaption>

      <div className="walk__diagram" {...hints.part('diagram')}>
        {INPUTS.map(({ id, number: n, input }) => (
          <button
            key={id}
            type="button"
            className={`walk__input walk__input--${id}`}
            data-var={input}
            aria-pressed={inputs[id] === 1}
            onClick={() => setInputs((now) => ({ ...now, [id]: now[id] ? 0 : 1 }))}
          >
            <span className="walk__input-name">{general ? text(`input${n}`) : text(id)}</span>
            <span className="walk__input-value">
              {general && <span className="walk__input-symbol">I{n} = </span>}
              {inputs[id]}
            </span>
            {!general && <span className="walk__input-state">{inputs[id] ? text('on') : text('off')}</span>}
          </button>
        ))}

        {/* Two layouts: left to right on wide screens, top to bottom on narrow
            ones (the CSS shows one). Each has its own lines and arrow. */}
        <div className="walk__links walk__links--across" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1="0" y1="25" x2="100" y2="50" {...link(INPUTS[0])} />
            <line x1="0" y1="75" x2="100" y2="50" {...link(INPUTS[1])} />
          </svg>
          {weightLabels}
        </div>
        <div className="walk__links walk__links--down" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1="16.667" y1="0" x2="50" y2="100" {...link(INPUTS[0])} />
            <line x1="83.333" y1="0" x2="50" y2="100" {...link(INPUTS[1])} />
          </svg>
          {weightLabels}
        </div>

        <div className="walk__neuron" data-var="t" aria-hidden="true">
          <span className="walk__neuron-label">{general ? `${text('total')} (T)` : text('total')}</span>
          <span className="walk__neuron-total">{number(total)}</span>
        </div>
        <div className="walk__bias" data-var="b" aria-hidden="true">
          <span className="walk__bias-arrow walk__bias-arrow--up">↑</span>
          <span className="walk__bias-arrow walk__bias-arrow--left">←</span>
          <span className="walk__bias-text">
            <span>{general ? `${text('bias')} (B)` : text('bias')}</span>{' '}
            <span>{general ? `= ${number(weights.bias)}` : number(weights.bias)}</span>
          </span>
        </div>

        <div className="walk__arrow walk__arrow--across" aria-hidden="true">
          <svg viewBox="0 0 24 12">
            <path d="M1 6h20M16 1.5 21.5 6 16 10.5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <div className="walk__arrow walk__arrow--down" aria-hidden="true">
          <svg viewBox="0 0 12 24">
            <path d="M6 1v20M1.5 16 6 21.5 10.5 16" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>

        <div className="walk__output" data-var="o" data-answer={answer} aria-hidden="true">
          {general && <span className="walk__output-text">{text('output')}</span>}
          <span className="walk__output-answer">{answer}</span>
          {!general && <span className="walk__output-text">{answer ? text('yes') : text('no')}</span>}
        </div>
      </div>

      <div className="walk__formula" {...hints.part('formula')}>
        {formula.map(([variable, symbol], index) => (
          <span key={`symbol-${index}`} className="walk__formula-symbol" data-var={variable ?? undefined}>
            {symbol}
          </span>
        ))}
        {formula.map(([variable, , value], index) => (
          <span key={`value-${index}`} className="walk__formula-value" data-var={variable ?? undefined}>
            {value}
          </span>
        ))}
      </div>
      <p className="walk__legend" {...hints.part('formula')}>
        {text('legend')}
      </p>
      <p className="walk__rule" aria-live="polite" {...hints.part('formula')}>
        {withVariables(text(rule, { total: number(total) }))}
      </p>

      <div className="walk__line" aria-hidden="true" {...hints.part('line')}>
        <div className="walk__track">
          <span className="walk__zone walk__zone--yes" />
          <span className="walk__zero" />
          <span className="walk__marker" data-var="t" data-answer={answer} style={{ left: `${marker}%` }} />
        </div>
        <div className="walk__scale">
          <span>{text(general ? 'lineNoGeneral' : 'lineNo')}</span>
          <span className="walk__scale-zero">0</span>
          <span>{text(general ? 'lineYesGeneral' : 'lineYes')}</span>
        </div>
      </div>

      <details className="walk__more" onToggle={refresh} {...hints.part('more')}>
        <summary className="walk__summary">
          <span className="walk__plus" aria-hidden="true">
            +
          </span>
          <span className="walk__minus" aria-hidden="true">
            −
          </span>
          {text('change')}
        </summary>
        {sliders.map(([name, variable, label]) => (
          <label key={name} className="walk__slider" data-var={variable}>
            <span>{label}</span>
            <span className="walk__slider-value">{number(weights[name])}</span>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.1"
              value={weights[name]}
              onChange={(event) => setWeights((now) => ({ ...now, [name]: Number(event.target.value) }))}
            />
          </label>
        ))}
        <button
          type="button"
          className="nl-button walk__reset"
          onClick={() => {
            setInputs({ sunny: 1, free: 1 })
            setWeights(EXAMPLE)
          }}
        >
          {text('reset')}
        </button>
      </details>
      <HintCard hints={hints} base={HINTS['perceptron-walk'].base} />
    </figure>
  )
}

// One decimal place, with a real minus sign: "−0.5".
function number(value) {
  return (Math.round(value * 10) / 10).toFixed(1).replace('-', '−')
}

// A number inside the formula: negatives in brackets, as in "+ (−0.5)".
function term(value) {
  return value < 0 ? `(${number(value)})` : number(value)
}
