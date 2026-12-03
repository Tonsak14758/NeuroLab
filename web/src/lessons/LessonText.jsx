import { useEffect, useRef } from 'react'
import LessonShortcut from './LessonShortcut.jsx'
import Maths from './Maths.jsx'
import PageLink from './PageLink.jsx'
import { LESSON_WIDGETS } from './widgets/index.js'

// Shows lesson text written in the dictionaries, as a list of blocks:
//   "A string"                     a paragraph
//   ["one", "two"]                 bullet points
//   { "widget": "perceptron-walk" } an interactive piece (see widgets/index.js)
//   { "maths": "I1 × W1 + … = T", "rows": [["label", "1 × 0.6 + … = 0.5"]], "legend": "I = input, …" }
//                                  a calculation, its formula above it (Maths.jsx);
//                                  every calculation is written this way
// and, inside paragraphs and bullet points:
//   "**two stars** round words make them bold"
//   "the [walk example](perceptron-walk)" opens that piece in a popup
//   "the [History page](/perceptron/explanation/history)" goes to that page,
//                                  with a way back (PageLink.jsx, linkAddress in lessons.js)
// readingKey marks the paragraph ("2") or bullet point ("2.1") being read
// aloud (see readAloud.js), which is highlighted and kept on screen.
export default function LessonText({ blocks, readingKey = null }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!readingKey) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current?.querySelector('[data-reading]')?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [readingKey])

  return (
    <div className="lesson-text" ref={ref}>
      {blocks.map((block, index) => (
        <Block key={index} block={block} index={index} readingKey={readingKey} />
      ))}
    </div>
  )
}

function Block({ block, index, readingKey }) {
  if (Array.isArray(block)) {
    return (
      <ul className="lesson-text__list">
        {block.map((item, itemIndex) => (
          <li key={itemIndex} className="lesson-text__item" data-reading={readingKey === `${index}.${itemIndex}` || undefined}>
            {/* A real character, not a list marker, so the intro animation draws it too. */}
            <span className="lesson-text__bullet" aria-hidden="true">
              •
            </span>
            <span>{inline(item)}</span>
          </li>
        ))}
      </ul>
    )
  }
  if (block && typeof block === 'object' && typeof block.maths === 'string') {
    return (
      <Maths className="lesson-text__maths" formula={block.maths} rows={block.rows ?? []} legend={block.legend} reading={readingKey === String(index)} />
    )
  }
  if (block && typeof block === 'object') {
    const entry = LESSON_WIDGETS[block.widget]
    if (!entry && import.meta.env.DEV) console.warn(`No lesson widget called "${block.widget}" (see widgets/index.js).`)
    // On wide screens the CSS moves widgets beside the text (lessons.css).
    return entry ? (
      <div className="lesson-text__widget">
        <entry.Component {...entry.props} />
      </div>
    ) : null
  }
  return (
    <p className="lesson-text__paragraph" data-reading={readingKey === String(index) || undefined}>
      {inline(block)}
    </p>
  )
}

// "a **word** here": every second piece between the stars is bold. Any piece
// may hold links: "[words](widget-name)" opens a popup, "[words](/page)" goes
// to a page. Keep a link wholly inside or outside bold: its words can't
// contain **.
function inline(text) {
  return String(text)
    .split('**')
    .map((piece, index) => {
      const content = withLinks(piece, index)
      return index % 2 === 1 ? <strong key={index}>{content}</strong> : content
    })
}

const LINK = /\[([^\]]+)\]\(([\w-]+|\/[\w/-]*)\)/g

function withLinks(text, pieceIndex) {
  const parts = []
  let end = 0
  for (const match of text.matchAll(LINK)) {
    if (match.index > end) parts.push(text.slice(end, match.index))
    const [, words, target] = match
    const key = `${pieceIndex}.${match.index}`
    parts.push(
      target.startsWith('/') ? (
        <PageLink key={key} to={target}>
          {words}
        </PageLink>
      ) : (
        <LessonShortcut key={key} widget={target}>
          {words}
        </LessonShortcut>
      ),
    )
    end = match.index + match[0].length
  }
  if (parts.length === 0) return text
  if (end < text.length) parts.push(text.slice(end))
  return parts
}
