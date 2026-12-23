import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-ext-400.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './index.css'
import './styles/motion.css'
import './motion.js'
import App from './App.tsx'

// ?state=… review switches: recorded real answers, in a chunk that is only fetched when the parameter is present.
const params = new URLSearchParams(location.search)
const review = params.has('state') ? (await import('./review/states')).reviewState(params) : undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App review={review} />
  </StrictMode>,
)
