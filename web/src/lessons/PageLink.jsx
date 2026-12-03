import { currentPath, href, isPlainClick, navigate } from '../router.js'
import { linkAddress } from './lessons.js'
import { leave } from './trail.js'
import './PageLink.css'

// Words in lesson text that go to another page, written
// "[the History page](/perceptron/explanation/history)" in the dictionaries
// (LessonText.jsx; linkAddress in lessons.js lists the kinds of target).
// Unlike a shortcut, which opens a popup, this changes the page, and the Back
// button (ReturnBar.jsx) brings the learner back to this spot. A solid line
// under the words and a page icon tell the two apart; the line is a border,
// not an underline, so the intro animation draws it too. Ctrl- or Cmd-click
// still opens the page in a new browser tab.
export default function PageLink({ to, children }) {
  const address = linkAddress(to)
  if (!address) {
    if (import.meta.env.DEV) console.warn(`A lesson link goes to "${to}", which isn't a page (see linkAddress in lessons.js).`)
    return children
  }
  return (
    <a
      href={href(address)}
      className="lesson-link"
      data-control="lessonLinks"
      onClick={(event) => {
        if (event.defaultPrevented || !isPlainClick(event)) return
        event.preventDefault()
        const from = currentPath()
        if (address !== from) {
          const link = event.currentTarget
          const links = [...document.querySelectorAll('.lesson-link')]
          leave({ path: from, link: links.indexOf(link), top: link.getBoundingClientRect().top, y: window.scrollY })
        }
        navigate(address)
      }}
    >
      {children}
      <PageIcon />
    </a>
  )
}

// A page with a folded corner. currentColor, so the intro's copy keeps the colour.
function PageIcon() {
  return (
    <svg className="lesson-link__icon" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M 4 1.5 H 9.5 L 13 5 V 13.5 Q 13 14.5 12 14.5 H 4 Q 3 14.5 3 13.5 V 2.5 Q 3 1.5 4 1.5 Z M 9.5 1.5 V 5 H 13 M 5.5 8.5 H 10.5 M 5.5 11.5 H 10.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
