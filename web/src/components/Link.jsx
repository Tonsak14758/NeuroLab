import { href, isPlainClick, navigate } from '../router.js'

// A link to a page in the app. It switches straight away, without the
// dissolve; Ctrl- or Cmd-click still opens it in a new browser tab. The new
// page starts at the top, unless `keepScroll` keeps the scroll position.
export default function Link({ to, keepScroll = false, onClick, ...props }) {
  return (
    <a
      {...props}
      href={href(to)}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !isPlainClick(event)) return
        event.preventDefault()
        navigate(to, { keepScroll })
      }}
    />
  )
}
