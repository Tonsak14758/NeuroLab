import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '../components/Link.jsx'
import { useDenoise } from '../denoise/context.js'
import { languageByCode } from '../i18n/languages.js'
import { useColourMapping } from './colours.js'
import LessonText from './LessonText.jsx'
import { lessonAddress, pageKeys, topicsOf } from './lessons.js'
import PageLink from './PageLink.jsx'
import { speakableUnits, speechSupported, useReadAloud } from './readAloud.js'
import './lessons.css'

// One page of a lesson. Under the lesson's title, its topics (Explanation,
// Summary, Try it, Challenge, Quiz) run across as tabs. A topic split into
// subtopics lists them, numbered, in a row under the tabs; the Summary has the
// Explanation's, and each summary page ends with a link to its full page.
// Previous and Next at the bottom go through every page in order, then on to
// the lessons either side, in any group.
//
// A page shows its text from the dictionaries (see lessons.js and
// LessonText.jsx), or "Coming soon." until it has some. A page with text has
// a read-aloud button at its top right.
export default function LessonPage({ lesson, pages, page, previousLesson, nextLesson, basePath, groupTitle }) {
  const { t, i18n } = useTranslation()
  const { refresh } = useDenoise()
  const [colourMapping] = useColourMapping()
  const lessonPath = `${basePath}/${lesson.id}`
  const readAloud = useReadAloud(languageByCode(i18n.language).speech, `${lesson.id}/${page.path}`)
  const headingRef = useRef(null)
  const stepsRef = useRef(null)
  const subtopicsRef = useRef(null)

  const lessonTitle = (other) => t(`lessons.${other.id}.title`)
  const topicName = (topic) => t(`lessons.topics.${topic.id}`)
  const pageTitle = (p) => {
    const { title } = pageKeys(lesson, p)
    return title ? t(title) : topicName(p.topic)
  }
  const text = textOf(t, pageKeys(lesson, page).text)

  // A summary page links to the page it sums up, once that page has text.
  const full = page.topic.id === 'summary' ? pages.find((p) => p.topic.id === 'explanation' && p.subtopic === page.subtopic) : null
  const fullText = full && textOf(t, pageKeys(lesson, full).text)

  const subtopics = pages.filter((p) => p.topic === page.topic && p.subtopic)
  useFitTitles(subtopicsRef, subtopics.map(pageTitle).join('|'))
  const at = pages.indexOf(page)
  const previous = pages[at - 1]
    ? { to: `${lessonPath}/${pages[at - 1].path}`, label: t('lessons.previous', { title: pageTitle(pages[at - 1]) }) }
    : previousLesson && { to: lessonAddress(previousLesson), label: t('lessons.previousLesson', { title: lessonTitle(previousLesson) }) }
  const next = pages[at + 1]
    ? { to: `${lessonPath}/${pages[at + 1].path}`, label: t('lessons.next', { title: pageTitle(pages[at + 1]) }) }
    : nextLesson && { to: lessonAddress(nextLesson), label: t('lessons.nextLesson', { title: lessonTitle(nextLesson) }) }

  // After Previous or Next, carry on from the new page's heading rather than
  // from a button at the bottom of it.
  useEffect(() => {
    if (stepsRef.current?.contains(document.activeElement)) headingRef.current?.focus({ preventScroll: true })
  }, [lesson.id, page.path])

  // Colour mapping can change from Settings too: re-sample the calculations' new colours.
  useEffect(() => {
    refresh()
  }, [colourMapping, refresh])

  const reading = readAloud.reading?.part === page.path
  const readLabel = reading ? t('lessons.readAloud.stop') : t('lessons.readAloud.read')

  return (
    <article className="lesson" aria-labelledby="lesson-title">
      <p className="lesson__back" data-control="lessons">
        <Link to={basePath}>
          <span aria-hidden="true">← </span>
          {groupTitle}
        </Link>
      </p>
      <p className="lesson__number">{t(lesson.numberLabel, { number: lesson.number })}</p>
      <h1 id="lesson-title" className="dashboard__title lesson__title">
        {lessonTitle(lesson)}
      </h1>
      <p className="lesson__summary">{t(`lessons.${lesson.id}.description`)}</p>

      {/* The tabs and subtopics stay in place on screen, so switching keeps the scroll position.
          Each tab goes straight to its topic's first page: a redirect would scroll to the top. */}
      <nav className="lesson__topics" data-control="lessons" aria-label={t('lessons.nav.topics')}>
        {topicsOf(lesson).map((topic) => (
          <Link
            key={topic.id}
            to={`${lessonPath}/${pages.find((p) => p.topic === topic).path}`}
            keepScroll
            className="lesson__topic"
            aria-current={topic === page.topic ? (page.subtopic ? 'true' : 'page') : undefined}
          >
            {topicName(topic)}
          </Link>
        ))}
      </nav>

      {subtopics.length > 0 && (
        <nav className="lesson__subtopics" data-control="lessons" aria-label={t('lessons.nav.subtopics', { topic: topicName(page.topic) })}>
          <ol className="lesson__subtopic-list" ref={subtopicsRef}>
            {subtopics.map((p, index) => (
              <li key={p.path}>
                {/* On narrow screens the links show only their numbers, so name each one in full. */}
                <Link
                  to={`${lessonPath}/${p.path}`}
                  keepScroll
                  className="lesson__subtopic"
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={pageTitle(p)}
                >
                  <span className="lesson__subtopic-number">{index + 1}</span>
                  <span className="lesson__subtopic-title">{pageTitle(p)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <section className="lesson__part" aria-labelledby="lesson-page-title">
        <div className="lesson__part-head">
          <h2 id="lesson-page-title" ref={headingRef} tabIndex={-1} className="lesson__part-title">
            {pageTitle(page)}
          </h2>
          {text && speechSupported && (
            <button
              type="button"
              className="lesson__read"
              data-control="readAloud"
              data-reading={reading || undefined}
              aria-label={readLabel}
              title={readLabel}
              onClick={() =>
                reading
                  ? readAloud.stop()
                  : readAloud.start(page.path, speakableUnits(text, t('lessons.readAloud.words', { returnObjects: true })))
              }
            >
              {reading ? <StopIcon /> : <SpeakerIcon />}
            </button>
          )}
        </div>
        {readAloud.noVoice === page.path && (
          <p className="lesson__read-status" role="status">
            {t('lessons.readAloud.noVoice')}
          </p>
        )}
        {text ? (
          <LessonText blocks={text} readingKey={reading ? readAloud.reading.key : null} />
        ) : (
          <p className="lesson__soon">{t('lessons.comingSoon')}</p>
        )}
        {fullText && (
          <p className="lesson__full">
            <PageLink to={`/${lesson.id}/${full.path}`}>{t('lessons.fullPage', { title: pageTitle(full) })}</PageLink>
          </p>
        )}
      </section>

      {(previous || next) && (
        <nav ref={stepsRef} className="lesson__steps" data-control="lessons" aria-label={t('lessons.nav.steps')}>
          {previous && (
            <Link to={previous.to} className="nl-button lesson__previous" rel="prev">
              <span aria-hidden="true">←</span>
              {previous.label}
            </Link>
          )}
          {next && (
            <Link to={next.to} className="nl-button lesson__next" rel="next">
              {next.label}
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </nav>
      )}
    </article>
  )
}

// A page's text from the dictionaries: a list of blocks, or null if it has none yet.
function textOf(t, key) {
  const text = t(key, { returnObjects: true })
  return Array.isArray(text) ? text : null
}

// The subtopic row shows every title when they all fit on one line
// (data-titles="all"); otherwise the numbers plus the open page's title
// ("open"). It measures again when the row's size, its titles or the fonts
// change. On narrow rows the CSS shows numbers only, whatever this says.
function useFitTitles(listRef, titles) {
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return undefined
    const done = new AbortController() // the fonts may finish loading after this row has gone
    const fit = () => {
      if (done.signal.aborted) return
      list.dataset.titles = 'all' // every title on one line, nothing shrunk (lessons.css)
      list.dataset.titles = list.scrollWidth <= list.clientWidth + 1 ? 'all' : 'open'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(list)
    document.fonts?.ready.then(fit)
    return () => {
      done.abort()
      observer.disconnect()
    }
  }, [listRef, titles])
}

// A speaker with sound waves.
function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
      <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />
    </svg>
  )
}
