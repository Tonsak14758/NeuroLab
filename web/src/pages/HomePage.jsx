import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { logIn, useAccount } from '../account/account.js'
import LoginDialog from '../components/LoginDialog.jsx'
import { useGo } from '../router.js'
import './HomePage.css'

// The landing page: the title, then Log in (or Dashboard once logged in).
export default function HomePage() {
  const { t } = useTranslation()
  const account = useAccount()
  const go = useGo()
  const [loginOpen, setLoginOpen] = useState(false)

  const loggedIn = (record) => {
    setLoginOpen(false)
    go('/dashboard', () => logIn(record))
  }

  return (
    <main className="home">
      <h1 className="home__title">
        {t('home.title')}
        <span className="home__cursor" aria-hidden="true" />
      </h1>
      {account ? (
        <button
          type="button"
          className="nl-button nl-button--primary home__action"
          data-control="homeButton"
          onClick={() => go('/dashboard')}
        >
          {t('home.dashboard')}
        </button>
      ) : (
        <button
          type="button"
          className="nl-button nl-button--primary home__action"
          data-control="homeButton"
          aria-haspopup="dialog"
          onClick={() => setLoginOpen(true)}
        >
          {t('home.login')}
        </button>
      )}
      {!account && <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} onLoggedIn={loggedIn} />}
    </main>
  )
}
