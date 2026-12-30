// Pre-render at build time (scripts/prerender.mjs). Never imports motion.js or the PDF viewer: both need a browser.
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App, prepare } from './App'
import { NOT_FOUND, ROUTES } from './routes'

export const routes = [...ROUTES, NOT_FOUND]

export async function render(path: string) {
  await prepare(path)
  return renderToString(<StaticRouter location={path}><App /></StaticRouter>)
}
