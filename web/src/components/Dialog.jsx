import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useAnimating } from '../denoise/context.js'
import { USABLE_DURING_ANIMATION } from '../denoise/duringAnimation.js'
import './Dialog.css'

// A modal panel with a title and a close button. Rendered into <body>,
// outside the intro, so it's never part of the animation. Escape, the close
// button and a click on the backdrop all call onClose. `control` names it in
// duringAnimation.js; while it has to wait for an animation, it looks paused.
export default function Dialog({ open, onClose, title, closeLabel, className = '', control, children }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const waiting = useAnimating() && !USABLE_DURING_ANIMATION[control]

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`dialog ${className}`}
      data-control={control}
      data-waiting={waiting || undefined}
      aria-busy={waiting || undefined}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose() // a click on the backdrop
      }}
    >
      <div className="dialog__panel">
        <div className="dialog__header">
          <h2 id={titleId} className="dialog__title">
            {title}
          </h2>
          <button type="button" className="dialog__close" aria-label={closeLabel} onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
