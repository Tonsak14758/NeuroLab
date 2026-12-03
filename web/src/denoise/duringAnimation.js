// What people can still use while the page animates: the opening intro, a
// dissolve (switching language, logging in or out, going home or to the
// dashboard) or a replay.
//
//   false: the control ignores clicks, taps and keys until the animation ends.
//   true:  the control keeps working during the animation.
//
// A control joins by carrying data-control="<name>" on itself or a parent.
// Anything unmarked, or marked with a name that isn't listed here, waits as
// if it were false. Moving focus with Tab, scrolling and browser shortcuts
// always work.
export const USABLE_DURING_ANIMATION = {
  languageFlag: false, // the flag, top right
  settingsButton: false, // the gear, top right
  settings: false, // everything in the Settings dialog
  homeButton: false, // Log in / Dashboard on the home page
  login: false, // everything in the Log in dialog
  dashboardNav: false, // the NeuroLab link and the dashboard tabs
  account: false, // the buttons in General > Account
  lessons: false, // the lesson lists, and the links in a lesson
  lessonWidgets: false, // interactive pieces inside lessons, e.g. the "go for a walk?" example
  lessonShortcuts: false, // words in lesson text that open a piece in a popup, and the popup's close button
  lessonLinks: false, // words in lesson text that go to another page, and the Back button that returns from it
  readAloud: false, // the read-aloud button on lesson parts
}

/** True if the element is in a control that USABLE_DURING_ANIMATION lets work during animations. */
export function usableDuringAnimation(element) {
  const control = element instanceof Element ? element.closest('[data-control]') : null
  if (!control) return false
  const name = control.dataset.control
  if (import.meta.env.DEV && !(name in USABLE_DURING_ANIMATION)) {
    console.warn(`data-control="${name}" isn't listed in USABLE_DURING_ANIMATION, so it waits for animations.`)
  }
  return USABLE_DURING_ANIMATION[name] === true
}
