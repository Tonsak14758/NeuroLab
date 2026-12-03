import { useTranslation } from 'react-i18next'
import { pageKeys, placeOf } from './lessons.js'
import { forget, goBack, useTrail } from './trail.js'
import './PageLink.css'

// After a link in lesson text (PageLink.jsx), "↩ Back to <that page>" stays
// at the bottom of the screen until it's used or closed (✕). It names the
// newest spot on the trail (trail.js), with its lesson when that's another one.
export default function ReturnBar({ path }) {
  const { t } = useTranslation()
  const spots = useTrail()
  const spot = spots.at(-1)
  if (!spot) return null

  const close = t('lessons.back.close')
  return (
    <div className="return-bar" data-control="lessonLinks" role="region" aria-label={t('lessons.back.region')}>
      <button type="button" className="return-bar__back" onClick={goBack}>
        <span className="return-bar__arrow" aria-hidden="true">
          ↩
        </span>
        <span className="return-bar__label">{t('lessons.back.label', { place: placeName(t, spot.path, path) })}</span>
      </button>
      <button type="button" className="return-bar__close" aria-label={close} title={close} onClick={forget}>
        ✕
      </button>
    </div>
  )
}

// "Multi-layer perceptrons" in the same lesson; "Lesson 1: Multi-layer
// perceptrons" from another one; a group's name for its list. A Summary page
// shares its title with its Explanation page, so it's "Summary: History…".
function placeName(t, to, from) {
  const place = placeOf(to)
  if (!place) return t('dashboard.title')
  if (!place.lesson) return t(place.group.label)
  const { title } = pageKeys(place.lesson, place.page)
  const topic = t(`lessons.topics.${place.page.topic.id}`)
  let page = title ? t(title) : topic
  if (title && place.page.topic.id !== 'explanation') page = t('lessons.back.inTopic', { topic, page })
  if (placeOf(from)?.lesson === place.lesson) return page
  return t('lessons.back.inLesson', { lesson: t(place.lesson.numberLabel, { number: place.lesson.number }), page })
}
