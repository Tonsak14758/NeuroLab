import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import TopBar from './components/TopBar.jsx'
import { useDenoise } from './denoise/context.js'
import DenoiseIntro from './denoise/DenoiseIntro.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import { isDashboardPath } from './pages/dashboard/tabs.js'
import HomePage from './pages/HomePage.jsx'
import { navigate, usePath } from './router.js'

export default function App() {
  const { t } = useTranslation()
  const path = usePath()
  const page = isDashboardPath(path) ? 'dashboard' : 'home'

  // Unknown addresses show the home page at "/".
  useEffect(() => {
    if (page === 'home' && path !== '/') navigate('/', { replace: true })
  }, [page, path])

  return (
    <DenoiseIntro
      statusText={(status) => t(`intro.${status.key}`, { step: status.step, steps: status.steps })}
      ambient={page === 'home'}
    >
      <TopBar />
      <Page page={page} />
    </DenoiseIntro>
  )
}

function Page({ page }) {
  const { refresh } = useDenoise()

  // A page that appears without a dissolve (the browser's Back button) still needs sampling.
  useEffect(() => {
    refresh()
  }, [page, refresh])

  return page === 'dashboard' ? <DashboardPage /> : <HomePage />
}
