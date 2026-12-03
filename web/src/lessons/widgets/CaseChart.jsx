import './CaseChart.css'

// The four cases of two inputs as the corners of a square: the first input up
// and the second across (I1 up and I2 across unless `axes` says otherwise),
// the way switch 1 and switch 2 sit left and right in the staircase light.
// Each axis is named on its side, and a corner is named (up, across) unless
// its result gives a `name`. Filled corners want 1 and hollow ones want 0; the
// mark beside each says whether the network gets it right. Each perceptron's
// line (where its total is 0) is drawn, and the part where the answer is 1 is
// tinted: with `region`, wherever region() says so (a grid of small cells, as
// the edge can curve); without it, where every line says yes. The `ring`ed
// case is the one shown elsewhere. Used by the staircase light
// (XorLayers.jsx), one perceptron learning (OnePerceptronLearner.jsx) and the
// 3-to-1 (TruthTableLearner.jsx: two squares, I1 = 0 and I1 = 1, sharing one
// CaseLegend).
//
//   results  [{ inputs: [up, across], want, got, name }]
//   lines    [{ id, name, weights: [up, across], bias, colour, dashed }]
//   region   optional (up, across) => true where the answer is 1
//   axes     the variables up and across, ['i1', 'i2'] by default
//   title    optional, over the square
//   legend   false leaves the legend out (several squares share a CaseLegend)
//   labels   { chart, wantOn, wantOff, saysOn }
//   hint     optional props for hint mode (../hints/useHints.js: hints.part(…))
//
// The SVG colours are real values, because the intro copies SVG as an image;
// the labels are HTML. With colour mapping on, the axes take their inputs' colours.
const LIGHT = '#ffd84d' // wants 1, and where the answer is 1
const OFF = '#7d8b84' // wants 0
const WHITE = '#ffffff'
const LO = -30 / 140 // the chart shows each input from LO to HI; the corners sit at 0 and 1
const HI = 170 / 140
const GRID = 50 // with `region`: cells across and up, each 4 units of the 200 × 200 drawing
// Where the point (up, across) sits in the 200 × 200 drawing.
const at = ([up, across]) => [30 + across * 140, 170 - up * 140]

export default function CaseChart({ results, ring = null, lines, region = null, axes = ['i1', 'i2'], title = null, legend = true, theme, labels, hint = null, className = '' }) {
  const box = [
    [LO, LO],
    [HI, LO],
    [HI, HI],
    [LO, HI],
  ]
  const on = region ? null : lines.reduce((polygon, p) => clip(polygon, p.weights, p.bias), box)
  const percent = (value) => `${value / 2}%`

  return (
    <figure className={`case-chart ${className}`} {...hint}>
      {title && <p className="case-chart__title">{title}</p>}
      <div className="case-chart__plot" role="img" aria-label={labels.chart}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <rect x="0.5" y="0.5" width="199" height="199" rx="6" fill="none" stroke={theme.dim} strokeOpacity="0.6" />
          {region ? <path d={regionPath(region)} fill={LIGHT} fillOpacity="0.16" /> : on.length > 2 && <polygon points={on.map((point) => at(point).join(',')).join(' ')} fill={LIGHT} fillOpacity="0.16" />}
          <rect x="30" y="30" width="140" height="140" fill="none" stroke={theme.dim} strokeDasharray="3 4" />
          {lines.map((p) => {
            const ends = segment(p.weights, p.bias)
            if (!ends) return null
            const [[x1, y1], [x2, y2]] = ends.map(at)
            return (
              <line
                key={p.id}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={p.colour}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={p.dashed ? '7 6' : undefined}
              />
            )
          })}
          {results.map(({ inputs, want }) => {
            const [cx, cy] = at(inputs)
            return (
              <g key={inputs.join('')}>
                {ring && inputs[0] === ring[0] && inputs[1] === ring[1] && <circle cx={cx} cy={cy} r="14" fill="none" stroke={WHITE} strokeWidth="1.5" />}
                <circle cx={cx} cy={cy} r="8" fill={want ? LIGHT : theme.bg} stroke={want ? LIGHT : OFF} strokeWidth="2" />
              </g>
            )
          })}
        </svg>
        {results.map(({ inputs, want, got, name }) => {
          const [cx, cy] = at(inputs)
          return (
            <span
              key={inputs.join('')}
              className="case-chart__mark"
              data-right={want === got || undefined}
              style={{ left: percent(cx), top: percent(inputs[0] ? cy - 22 : cy + 22), color: want === got ? theme.right : theme.wrong }}
            >
              {name ?? `(${inputs[0]}, ${inputs[1]})`} {want === got ? '✓' : '✗'}
            </span>
          )
        })}
        <span className="case-chart__axis" data-var={axes[0]} style={{ left: percent(10), top: '50%' }}>
          {axes[0].toUpperCase()} ↑
        </span>
        <span className="case-chart__axis" data-var={axes[1]} style={{ left: '50%', top: percent(192) }}>
          {axes[1].toUpperCase()} →
        </span>
      </div>
      {legend && <CaseLegend lines={lines} labels={labels} />}
    </figure>
  )
}

/** The key to the chart: wants 1, wants 0, where the answer is 1, and each line. */
export function CaseLegend({ lines, labels, className = '' }) {
  return (
    <ul className={`case-chart__legend ${className}`}>
      <li>
        <Swatch>
          <circle cx="8" cy="8" r="5" fill={LIGHT} stroke={LIGHT} strokeWidth="2" />
        </Swatch>
        {labels.wantOn}
      </li>
      <li>
        <Swatch>
          <circle cx="8" cy="8" r="5" fill="none" stroke={OFF} strokeWidth="2" />
        </Swatch>
        {labels.wantOff}
      </li>
      <li>
        <Swatch>
          <rect x="1" y="1" width="14" height="14" rx="2" fill={LIGHT} fillOpacity="0.3" />
        </Swatch>
        {labels.saysOn}
      </li>
      {lines.map((p) => (
        <li key={p.id}>
          <Swatch>
            <line
              x1="1"
              y1="8"
              x2="15"
              y2="8"
              stroke={p.colour}
              strokeWidth="2.5"
              strokeLinecap={p.dashed ? 'butt' : 'round'}
              strokeDasharray={p.dashed ? '4 3' : undefined}
            />
          </Swatch>
          {p.name}
        </li>
      ))}
    </ul>
  )
}

function Swatch({ children }) {
  return (
    <svg className="case-chart__swatch" viewBox="0 0 16 16" aria-hidden="true">
      {children}
    </svg>
  )
}

// Where region() says the answer is 1, as one path: row by row, each run of
// cells next to each other is one rectangle. One path, so no seams show
// between the rows.
function regionPath(region) {
  const size = 200 / GRID
  const step = (HI - LO) / GRID
  let d = ''
  for (let r = 0; r < GRID; r += 1) {
    const up = HI - (r + 0.5) * step
    let start = -1
    for (let c = 0; c <= GRID; c += 1) {
      const inside = c < GRID && region(up, LO + (c + 0.5) * step)
      if (inside && start < 0) start = c
      if (!inside && start >= 0) {
        d += `M${start * size} ${r * size}h${(c - start) * size}v${size}h${(start - c) * size}z`
        start = -1
      }
    }
  }
  return d
}

// The part of a polygon where weights · (up, across) + bias is above 0 (one
// step of Sutherland–Hodgman clipping).
function clip(polygon, [w1, w2], bias) {
  const f = ([a, b]) => w1 * a + w2 * b + bias
  const out = []
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    const [fp, fq] = [f(p), f(q)]
    if (fp > 0) out.push(p)
    if (fp > 0 !== fq > 0) {
      const s = fp / (fp - fq)
      out.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])])
    }
  })
  return out
}

// Where the line weights · (up, across) + bias = 0 crosses the chart, or null.
function segment([w1, w2], bias) {
  const near = (value) => value >= LO - 1e-9 && value <= HI + 1e-9
  const points = []
  if (Math.abs(w2) > 1e-9) for (const a of [LO, HI]) if (near(-(w1 * a + bias) / w2)) points.push([a, -(w1 * a + bias) / w2])
  if (Math.abs(w1) > 1e-9) for (const b of [LO, HI]) if (near(-(w2 * b + bias) / w1)) points.push([-(w2 * b + bias) / w1, b])
  let best = null
  let far = 1e-12
  for (const p of points) {
    for (const q of points) {
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
      if (d > far) [far, best] = [d, [p, q]]
    }
  }
  return best
}
