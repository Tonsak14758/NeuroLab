import { GROUPS } from '../../lessons/lessons.js'
import AccountTab from './AccountTab.jsx'
import LessonsTab from './LessonsTab.jsx'

// The dashboard's tabs, all in one list. Parent tabs run across the top; the
// selected parent's child tabs run down the left. Adding a tab is one entry
// here plus its label in each dictionary.
//
// A child tab's Content gets { tab, subpath, basePath }: the tab itself, the
// rest of the address after the tab (e.g. a lesson id, only for tabs marked
// subpages: true), and the tab's own address. Content writes the page's <h1>.
//
// Learning's child tabs are the lesson groups, listed in lessons/lessons.js.
export const DASHBOARD_TABS = [
  {
    id: 'general',
    label: 'dashboard.general.title',
    children: [{ id: 'account', label: 'dashboard.general.account', Content: AccountTab }],
  },
  {
    id: 'learning',
    label: 'dashboard.learning.title',
    children: GROUPS.map((group) => ({ id: group.id, label: group.label, Content: LessonsTab, group: group.id, subpages: true })),
  },
]

/** True for "/dashboard" and every address under it. */
export function isDashboardPath(path) {
  return path === '/dashboard' || path.startsWith('/dashboard/')
}

/** The address of a tab, such as "/dashboard/general/account". */
export function tabPath(parent, child = parent.children[0]) {
  return `/dashboard/${parent.id}/${child.id}`
}

/**
 * The tabs an address points to, and the rest of the address after them.
 * An unknown or missing tab means the first one. The rest is dropped unless
 * the tab has sub-pages.
 */
export function findTabs(path) {
  const [parentId, childId, ...rest] = path.split('/').slice(2)
  const parent = DASHBOARD_TABS.find((tab) => tab.id === parentId) ?? DASHBOARD_TABS[0]
  const child = parent.id === parentId ? parent.children.find((tab) => tab.id === childId) : undefined
  if (!child) return { parent, child: parent.children[0], subpath: '' }
  return { parent, child, subpath: child.subpages ? rest.join('/') : '' }
}
