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
import './ActivationCurves.css'

// Lesson 1, Activation functions: the step, sigmoid and ReLU drawn against
// the total T (across, −3 to 3), with the Output going up. Pick a function and
// move T with the slider: the ringed dot shows its Output, and the working
// underneath is the named step, "T → sigmoid → Output", for the slider's T and
// for the walk example's two sunny days (T = 0.5 and 0.1), which stay on the
// curve as dots. With the step both give 1; sigmoid and ReLU keep them apart.
// ReLU's Output axis goes up to 3, so its straight line fits.
//
// `start` picks the first function. With colour mapping on (../colours.js),
// T is white and the Output green: on the axes, the slider, the guide lines
// and the working. The SVG colours are real values, because the intro copies
// SVG as an image; every label is HTML.
const FUNCTIONS = {
  step: { apply: (t) => (t > 0 ? 1 : 0), top: 1, ticks: [0, 0.5, 1], show: (v) => String(v) },
  sigmoid: { apply: (t) => 1 / (1 + Math.exp(-t)), top: 1, ticks: [0, 0.5, 1], show: (v) => v.toFixed(2) },
  relu: { apply: (t) => Math.max(0, t), top: 3, ticks: [0, 1, 2, 3], show: (v) => (v === 0 ? '0' : number(v)) },
}
// Its name in the working: the same in every language, like the symbols.
const NAMES = { step: 'step', sigmoid: 'sigmoid', relu: 'ReLU' }
const DAYS = [
  ['withFree', 0.5],
  ['withoutFree', 0.1],
]
const T_MIN = -3
const T_MAX = 3
const TICKS_T = [-3, -2, -1, 0, 1, 2, 3]
const DAY = '#ffd84d' // the two sunny days

// The drawing is 300 × 200: T runs across from x = 40 to 290, the Output up from y = 170 to 20.
const xOf = (t) => 40 + ((t - T_MIN) / (T_MAX - T_MIN)) * 250
const yOf = (v, top) => 170 - (v / top) * 150

export default function ActivationCurves({ start = 'sigmoid' }) {
  const { t } = useTranslation()
  const { refresh } = useDenoise()
  const [fn, setFn] = useState(start)
  const [total, setTotal] = useState(0.5)
  const hints = useHints(HINTS['activation-curves'].parts)
  const [colourful] = useColourMapping()
  const { values: colours, variables } = useVariableColours()
  const [theme] = useState(() => {
    const root = getComputedStyle(document.documentElement)
    const read = (name, fallback) => root.getPropertyValue(name).trim() || fallback
    return { green: read('--nl-green', '#3dff8f'), dim: read('--nl-green-dim', '#1f8a4f'), text: read('--nl-text', '#b4f1cd') }
  })
  const text = (key, options) => t(`lessons.perceptron.curves.${key}`, options)

  // The page changed in place: re-sample it (debounced), so a dissolve starts from what's shown.
  useEffect(() => {
    refresh()
  }, [fn, total, colourful, hints.current, refresh])

  const f = FUNCTIONS[fn]
  const line = (value) => `${number(value)} → ${NAMES[fn]} → ${f.show(f.apply(value))}`
  const rows = [[text('now'), line(total)], ...DAYS.map(([key, value]) => [text(key), line(value)])]

  return (
    <figure className="curves" data-control="lessonWidgets" data-colours={colourful ? 'on' : 'off'} style={variables} {...hints.root}>
      <figcaption className="curves__caption">
        <span className="curves__title lesson-widget__title">{text('title')}</span>
        <span className="curves__hint">{text('hint')}</span>
      </figcaption>

      <div className="curves__top" {...hints.part('functions')}>
        <div className="curves__functions" role="group" aria-label={text('functions')}>
          {Object.keys(FUNCTIONS).map((name) => (
            <button key={name} type="button" aria-pressed={fn === name} onClick={() => setFn(name)}>
              {text(name)}
            </button>
          ))}
        </div>
        <div className="widget-tools">
          <HintButton hints={hints} />
          <ColourButton className="curves__colours" />
        </div>
      </div>
      {fn === 'relu' && <p className="curves__name">{text('reluName')}</p>}

      <Plot
        fn={fn}
        total={total}
        colourful={colourful}
        colours={colours}
        theme={theme}
        labels={{ chart: text('chart'), t: text('axisT'), output: text('axisOutput') }}
        hint={hints.part('plot')}
      />
      <ul className="curves__legend" {...hints.part('plot')}>
        {DAYS.map(([key, value], i) => (
          <li key={key}>
            <svg className="curves__swatch" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="4.5" fill={i === 0 ? DAY : theme.text} />
            </svg>
            {text(key)} (T = {number(value)})
          </li>
        ))}
      </ul>

      <label className="curves__slider" data-var="t" {...hints.part('slider')}>
        <span>{text('total')}</span>
        <span className="curves__slider-value">{number(total)}</span>
        <input type="range" min={T_MIN} max={T_MAX} step="0.1" value={total} onChange={(event) => setTotal(Number(event.target.value))} />
      </label>
      <div className="curves__working" {...hints.part('working')}>
        <Maths formula={`T → ${NAMES[fn]} → Output`} rows={rows} legend={text(`legend.${fn}`)} />
      </div>
      <HintCard hints={hints} base={HINTS['activation-curves'].base} />
    </figure>
  )
}

// The curve, the two sunny days, and the slider's T: ringed, with guide lines
// down to T and across to its Output.
function Plot({ fn, total, colourful, colours, theme, labels, hint }) {
  const f = FUNCTIONS[fn]
  const y = (v) => yOf(v, f.top)
  const percent = (value, size) => `${(value / size) * 100}%`
  // Sigmoid is smooth: many short pieces. Step and ReLU are straight pieces.
  const curve =
    fn === 'sigmoid'
      ? Array.from({ length: 121 }, (_, i) => T_MIN + (i * (T_MAX - T_MIN)) / 120).map((v) => `${xOf(v).toFixed(1)},${y(f.apply(v)).toFixed(1)}`)
      : fn === 'step'
        ? [`${xOf(T_MIN)},${y(0)}`, `${xOf(0)},${y(0)}`, `M ${xOf(0)},${y(1)}`, `${xOf(T_MAX)},${y(1)}`]
        : [`${xOf(T_MIN)},${y(0)}`, `${xOf(0)},${y(0)}`, `${xOf(T_MAX)},${y(3)}`]
  const path = `M ${curve.join(' L ').replace(/ L M /g, ' M ')}`
  const point = { x: xOf(total), y: y(f.apply(total)) }
  const tColour = colourful ? colours.t : theme.dim
  const outputColour = colourful ? colours.o : theme.dim

  return (
    <div className="curves__plot" role="img" aria-label={labels.chart} {...hint}>
      <svg viewBox="0 0 300 200" aria-hidden="true">
        <rect x="0.5" y="0.5" width="299" height="199" rx="6" fill="none" stroke={theme.dim} strokeOpacity="0.6" />
        {TICKS_T.map((v) => (
          <line key={`t${v}`} x1={xOf(v)} y1={y(0)} x2={xOf(v)} y2={y(f.top)} stroke={theme.dim} strokeOpacity={v === 0 ? 0.9 : 0.35} strokeDasharray={v === 0 ? '4 3' : '2 4'} />
        ))}
        {f.ticks.map((v) => (
          <line key={`o${v}`} x1={xOf(T_MIN)} y1={y(v)} x2={xOf(T_MAX)} y2={y(v)} stroke={theme.dim} strokeOpacity={v === 0 ? 0.9 : 0.35} strokeDasharray={v === 0 ? undefined : '2 4'} />
        ))}
        <line x1={point.x} y1={point.y} x2={point.x} y2={y(0)} stroke={tColour} strokeWidth="1.5" strokeDasharray="3 3" />
        <line x1={xOf(T_MIN)} y1={point.y} x2={point.x} y2={point.y} stroke={outputColour} strokeWidth="1.5" strokeDasharray="3 3" />
        <path d={path} fill="none" stroke={theme.green} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {DAYS.map(([key, value], i) => (
          <circle key={key} cx={xOf(value)} cy={y(f.apply(value))} r="4.5" fill={i === 0 ? DAY : theme.text} />
        ))}
        <circle cx={point.x} cy={point.y} r="8" fill="none" stroke="#ffffff" strokeWidth="1.8" />
      </svg>
      {TICKS_T.map((v) => (
        <span key={`t${v}`} className="curves__tick curves__tick--t" style={{ left: percent(xOf(v), 300), top: percent(184, 200) }}>
          {String(v).replace('-', '−')}
        </span>
      ))}
      {f.ticks.map((v) => (
        <span key={`o${v}`} className="curves__tick curves__tick--output" style={{ left: percent(24, 300), top: percent(y(v), 200) }}>
          {v}
        </span>
      ))}
      <span className="curves__axis curves__axis--t" data-var="t" style={{ left: percent(284, 300), top: percent(y(0) - 10, 200) }}>
        {labels.t} →
      </span>
      <span className="curves__axis curves__axis--output" data-var="o" style={{ left: percent(46, 300), top: percent(9, 200) }}>
        ↑ {labels.output}
      </span>
      <span className="curves__value" data-var="o" style={{ left: percent(point.x, 300), top: percent(point.y - 16, 200) }}>
        {FUNCTIONS[fn].show(f.apply(total))}
      </span>
    </div>
  )
}

// One decimal place, with a real minus sign: "−0.5".
function number(value) {
  const rounded = Math.round(value * 10) / 10
  return (rounded === 0 ? 0 : rounded).toFixed(1).replace('-', '−')
}
