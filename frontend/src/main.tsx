import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope/wght.css' // each file has its unicode-range: latin-ext loads only when needed
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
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
