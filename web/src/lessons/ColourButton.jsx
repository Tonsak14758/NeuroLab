import { useTranslation } from 'react-i18next'
import { useColourMapping, useVariableColours } from './colours.js'

// The palette button that turns colour mapping on or off (colours.js). Every
// diagram that shows a variable in more than one place has one; they all
// change the same setting, so colours go on or off everywhere at once.
const DOTS = [
  [7.6, 11.6, 'i1'],
  [9.8, 7.6, 'w1'],
  [14.4, 7.4, 'i2'],
  [17.3, 10.9, 'w2'],
]

export default function ColourButton({ className = '' }) {
  const { t } = useTranslation()
  const [on, setOn] = useColourMapping()
  const { values } = useVariableColours()
  const label = t('lessons.colours.button')
  return (
    <button
      type="button"
      className={`colour-button ${className}`}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => setOn(!on)}
    >
      <PaletteIcon colours={on ? values : null} />
    </button>
  )
}

// A paint palette. Its dots show the variables' colours when mapping is on.
function PaletteIcon({ colours }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8h2.1A4.3 4.3 0 0 0 21 10.8C21 6.5 17 3 12 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {DOTS.map(([cx, cy, variable]) => (
        <circle key={variable} cx={cx} cy={cy} r="1.55" fill={colours ? colours[variable] : 'currentColor'} />
      ))}
    </svg>
  )
}
