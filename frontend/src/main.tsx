import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/schibsted-grotesk/wght.css' // each file has its unicode-range: latin-ext loads only when needed
import '@fontsource/gloock/400.css'
import '@fontsource/noto-naskh-arabic/arabic-400.css'
import './index.css'
import './styles/motion.css'
import './motion.js'
import { App, prepare } from './App'
import { matchRoute } from './routes'

const root = document.getElementById('root')!
const app = <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>

// The page's own chunk first, so the first render is complete. A failed chunk is shown by the page itself.
await prepare(location.pathname).catch(() => {})

// The build pre-renders each page (data-path says which): keep that HTML when it is the page that was asked for.
// The shared 404 page is also served for unknown documents, which have their own message.
if (root.dataset.path === matchRoute(location.pathname).path && !(root.dataset.path === '*' && location.pathname.startsWith('/documents/'))) hydrateRoot(root, app)
else createRoot(root).render(app)
