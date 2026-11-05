import { useTranslation } from 'react-i18next'
import TopBar from './components/TopBar.jsx'
import DenoiseIntro from './denoise/DenoiseIntro.jsx'
import './App.css'

export default function App() {
  const { t } = useTranslation()

  return (
    <DenoiseIntro statusText={(status) => t(`intro.${status.key}`, { step: status.step, steps: status.steps })}>
      <TopBar />
      <main className="home">
        <h1 className="home__title">
          {t('home.title')}
          <span className="home__cursor" aria-hidden="true" />
        </h1>
      </main>
    </DenoiseIntro>
  )
}
