import { useTranslation } from 'react-i18next'
import './hints.css'

// The light bulb that starts hint mode (useHints.js), next to a diagram's
// palette button; pressed again, it leaves. Its drawing uses currentColor,
// which the intro's copy of the SVG keeps.
export default function HintButton({ hints, className = '' }) {
  const { t } = useTranslation()
  const label = t('lessons.hints.button')
  return (
    <button
      type="button"
      className={`hint-button ${className}`}
      aria-pressed={hints.on}
      aria-label={label}
      title={label}
      onClick={hints.on ? hints.stop : hints.start}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.2a5.8 5.8 0 0 0-3.4 10.5c.6.5 1 1.2 1 2v.8h4.8v-.8c0-.8.4-1.5 1-2A5.8 5.8 0 0 0 12 3.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M9.8 19h4.4 M10.6 21.3h2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  )
}
