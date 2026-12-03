import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '../components/Link.jsx'
import { useDenoise } from '../denoise/context.js'
import ReturnBar from '../lessons/ReturnBar.jsx'
import { arrive, scrollBackTo } from '../lessons/trail.js'
import { href, isPlainClick, navigate, takeMove, useGo, usePath } from '../router.js'
import { DASHBOARD_TABS, findTabs, tabPath } from './dashboard/tabs.js'
import './DashboardPage.css'

// The dashboard: parent tabs across the top, the selected parent's child tabs
// down the left, and the selected child tab's content in the rest. The tabs
// are listed in dashboard/tabs.js. Tabs switch straight away, without the
// dissolve.
export default function DashboardPage() {
  const { t } = useTranslation()
  const path = usePath()
  const go = useGo()
  const { refresh } = useDenoise()
  const { parent, child, subpath } = findTabs(path)
  const basePath = tabPath(parent, child)
  const current = subpath ? `${basePath}/${subpath}` : basePath
  const Content = child.Content

  // "/dashboard" or an unknown tab: show the address of what's on screen.
  useEffect(() => {
    if (path !== current) navigate(current, { replace: true })
  }, [path, current])

  // Another tab or lesson: start at the top, and re-sample the page. A link
  // that asked to stay where it is (a lesson's topic tabs and subtopics) keeps
  // the scroll position; coming back from a link in lesson text, with its Back
  // button or the browser's, lands where that link was (lessons/trail.js).
  useEffect(() => {
    const how = takeMove(current)
    const spot = arrive(current, how)
    if (spot) scrollBackTo(spot)
    else if (how !== 'keep') window.scrollTo(0, 0)
    refresh()
  }, [current, refresh])

  return (
    <div className="dashboard">
      <header className="dashboard__header" data-control="dashboardNav">
        <a
          className="dashboard__home"
          href={href('/')}
          onClick={(event) => {
            if (!isPlainClick(event)) return
            event.preventDefault()
            go('/')
          }}
        >
          {t('app.name')}
        </a>
      </header>

      <nav className="dashboard__parents" data-control="dashboardNav" aria-label={t('dashboard.title')}>
        {DASHBOARD_TABS.map((tab) => (
          <Link
            key={tab.id}
            to={tabPath(tab)}
            className="dashboard__parent"
            aria-current={tab === parent ? 'true' : undefined}
          >
            {t(tab.label)}
          </Link>
        ))}
      </nav>

      <div className="dashboard__body">
        <nav className="dashboard__children" data-control="dashboardNav" aria-label={t(parent.label)}>
          {parent.children.map((tab) => (
            <Link
              key={tab.id}
              to={tabPath(parent, tab)}
              className="dashboard__child"
              aria-current={tab === child ? (subpath ? 'true' : 'page') : undefined}
            >
              {t(tab.label)}
            </Link>
          ))}
        </nav>
        <main className="dashboard__content">
          <Content tab={child} subpath={subpath} basePath={basePath} />
        </main>
      </div>
      <ReturnBar path={current} />
    </div>
  )
}
