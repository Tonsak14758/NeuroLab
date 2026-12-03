import { useTranslation } from 'react-i18next'
import { useGo } from '../router.js'
import './HomePage.css'

// The landing page: the title, then the button that opens the dashboard.
export default function HomePage() {
  const { t } = useTranslation()
  const go = useGo()

  return (
    <main className="home">
      <h1 className="home__title">
        {t('home.title')}
        <span className="home__cursor" aria-hidden="true" />
      </h1>
      <button
        type="button"
        className="nl-button nl-button--primary home__action"
        data-control="homeButton"
        onClick={() => go('/dashboard')}
      >
        {t('home.dashboard')}
      </button>
    </main>
  )
}
