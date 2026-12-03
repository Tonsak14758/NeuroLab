import { useColourMapping, useVariableColours, variableOf } from './colours.js'
import './Maths.css'

// A worked calculation with its formula right above it, term by term: the
// symbols on top, then a line of numbers for each case, each number under its
// symbol, and a legend. Every calculation in the lessons is shown this way,
// because learners are newcomers and can't keep in mind what each number is.
//
// The formula and each line put one space between terms, so the nth term of a
// line sits under the nth symbol:
//   formula "I1 × W1 + I2 × W2 + B = T → Output"
//   line    "1 × 0.6 + 1 × 0.4 + (−0.5) = 0.5 → 1"
// A line can have a label ("A sunny day with free time"), shown beside it, or
// above it when the block is narrow. In lesson text it's the block
// { "maths": formula, "rows": [[label, line], …], "legend": "…" }.
//
// With colour mapping on (colours.js), each variable's symbol and the numbers
// under it share that variable's colour.
export default function Maths({ formula, rows, legend, className = '', reading = false }) {
  const [colourful] = useColourMapping()
  const { variables } = useVariableColours()
  const symbols = formula.split(' ')
  const vars = symbols.map((symbol) => variableOf(symbol) ?? undefined)
  const labelled = rows.some(([label]) => label)
  return (
    <figure
      className={`maths ${className}`}
      data-reading={reading || undefined}
      data-colours={colourful ? 'on' : 'off'}
      style={colourful ? variables : undefined}
    >
      <div className="maths__grid" data-labels={labelled || undefined} style={{ '--terms': symbols.length }}>
        <span className="maths__label maths__corner" aria-hidden="true" />
        {symbols.map((symbol, i) => (
          <span key={i} className="maths__symbol" data-var={vars[i]}>
            {symbol}
          </span>
        ))}
        {rows.map(([label, line], r) => (
          <div key={r} className="maths__row">
            <span className="maths__label">{label}</span>
            {line.split(' ').map((value, i) => (
              <span key={i} className="maths__value" data-var={vars[i]}>
                {value}
              </span>
            ))}
          </div>
        ))}
      </div>
      {legend && <figcaption className="maths__legend">{legend}</figcaption>}
    </figure>
  )
}
