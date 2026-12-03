import { useTranslation } from 'react-i18next'
import { FIELDS } from './hints.js'
import './hints.css'

// The card for the step that's showing (useHints.js): "Hint 2 of 7", the
// section's name, then what it is, what you can do, what to look for and
// what it changes (whichever the dictionary has, under `base`), with Back,
// Next (Done on the last step) and ✕ to leave. Last in the diagram, so it
// sticks to the bottom of the screen.
export default function HintCard({ hints, base }) {
  const { t, i18n } = useTranslation()
  const { on, at, count, current, card, stop, next, back } = hints
  if (!on) return null
  const key = `${base}.${current}`
  const last = at === count - 1
  const word = (name) => t(`lessons.hints.${name}`)

  return (
    <section ref={card} className="hint-card" tabIndex={-1} aria-label={word('region')}>
      <div className="hint-card__top">
        <span className="hint-card__count">{t('lessons.hints.count', { number: at + 1, total: count })}</span>
        <button type="button" className="hint-card__exit" aria-label={word('exit')} title={word('exit')} onClick={stop}>
          ✕
        </button>
      </div>
      <div className="hint-card__body" aria-live="polite">
        <p className="hint-card__title">{t(`${key}.title`)}</p>
        <dl className="hint-card__fields">
          {FIELDS.filter((field) => i18n.exists(`${key}.${field}`)).map((field) => (
            <div key={field} className="hint-card__field" data-field={field}>
              <dt>{word(field)}</dt>
              <dd>{t(`${key}.${field}`)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="hint-card__nav">
        <button type="button" className="nl-button hint-card__back" disabled={at === 0} onClick={back}>
          ← {word('back')}
        </button>
        <button type="button" className="nl-button nl-button--primary hint-card__next" onClick={next}>
          {last ? word('done') : `${word('next')} →`}
        </button>
      </div>
    </section>
  )
}
