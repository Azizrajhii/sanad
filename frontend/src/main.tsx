import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/instrument-serif/400.css' // latin + latin-ext, each with its unicode-range
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './index.css'
import './styles/motion.css'
import './motion.js'
import App from './App.tsx'

// ?state=… review switches: recorded answers and staged errors, on the dev server only; the production build leaves them out.
const params = new URLSearchParams(location.search)
const review = import.meta.env.DEV && params.has('state') ? (await import('./review/states')).reviewState(params) : undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App review={review} />
  </StrictMode>,
)
