import DenoiseIntro from './denoise/DenoiseIntro.jsx'
import './App.css'

export default function App() {
  return (
    <DenoiseIntro>
      <main className="home">
        <h1 className="home__title">
          NeuroLab
          <span className="home__cursor" aria-hidden="true" />
        </h1>
      </main>
    </DenoiseIntro>
  )
}
