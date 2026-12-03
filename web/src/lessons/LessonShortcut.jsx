import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Dialog from '../components/Dialog.jsx'
import { LESSON_WIDGETS } from './widgets/index.js'
import './LessonShortcut.css'

// Words in lesson text that open one of the interactive pieces in a popup,
// written "[walk example](perceptron-walk)" in the dictionaries (see
// LessonText.jsx). Handy when the piece is on another page, or has scrolled
// out of view. The popup holds a fresh copy of the piece, made only while it's
// open, so it starts from the beginning and the copy on the page is untouched.
export default function LessonShortcut({ widget, children }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const entry = LESSON_WIDGETS[widget]
  if (!entry) {
    if (import.meta.env.DEV) console.warn(`No lesson widget called "${widget}" (see widgets/index.js).`)
    return children
  }
  const { Component, title, props } = entry

  return (
    <>
      <button type="button" className="lesson-shortcut" data-control="lessonShortcuts" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
        <PopupIcon />
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t(title)}
        closeLabel={t('lessons.shortcut.close')}
        className="dialog--widget"
        control="lessonShortcuts"
      >
        <div className="lesson-popup">{open && <Component {...props} />}</div>
      </Dialog>
    </>
  )
}

// Two windows, one in front of the other: this opens on top of the page.
// currentColor, so the intro's copy keeps the colour.
function PopupIcon() {
  return (
    <svg className="lesson-shortcut__icon" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M 5.5 4.5 V 3 Q 5.5 1.5 7 1.5 H 13 Q 14.5 1.5 14.5 3 V 9 Q 14.5 10.5 13 10.5 H 11.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="1.5" y="5.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}
