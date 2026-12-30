import { Component, Suspense, lazy, useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { cleanPath, matchRoute, NOT_FOUND, type Route } from './routes'
import { useAnnouncement } from './ui'

/** An unknown document gets the reader's own message, in the frame of a normal page. */
const routeFor = (pathname: string): Route =>
  cleanPath(pathname).startsWith('/documents/') && matchRoute(pathname) === NOT_FOUND ? { ...NOT_FOUND, path: '/documents/*', title: 'This document isn’t in the library, Sanad', chunk: '', load: () => import('./routes/UnknownDocument') } : matchRoute(pathname)

const pages = new Map<string, ComponentType>()

/** Loads a page before the first render, so it is not lazy then. */
export async function prepare(pathname: string) {
  const route = routeFor(pathname)
  pages.set(route.path, (await route.load()).default)
}

function pageOf(route: Route): ComponentType {
  // One component for all documents, so going from one to the next keeps the module.
  if (!pages.has(route.path)) pages.set(route.path, lazy(route.load))
  return pages.get(route.path)!
}

class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page message-page" role="alert">
        <h1>This page didn’t load</h1>
        <p>Check your connection, then reload the page.</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}

/** Title, description, focus and scroll of a page. Depends on the path only: a query change moves nothing. */
function useRouteChrome(route: Route, pathname: string, hash: string) {
  const type = useNavigationType()
  const first = useRef(true)
  useEffect(() => {
    document.title = route.title
    document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = route.description
    const isFirst = first.current
    first.current = false
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target && (isFirst || type !== 'POP')) {
      target.scrollIntoView()
      const heading = target.querySelector<HTMLElement>('h2') ?? target
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      return
    }
    if (isFirst) return
    document.getElementById('main')!.focus({ preventScroll: true })
    if (type !== 'POP') window.scrollTo(0, 0) // on Back the browser restores the position itself
  }, [pathname])
  useEffect(() => () => void (first.current = true), []) // StrictMode runs effects twice
}

function LiveRegion() {
  const { text, n } = useAnnouncement()
  return <div className="sr-status sr-only" role="status" aria-live="polite"><span key={n}>{text}</span></div>
}

export function App() {
  const { pathname, hash } = useLocation()
  const route = routeFor(pathname)
  const Page = pageOf(route)
  const demo = route.path === '/demo'
  useRouteChrome(route, pathname, hash)
  return (
    <div className={route.locked ? 'app-frame' : 'site-frame'}>
      <a href={demo ? '#question' : '#main'} className="skip">{demo ? 'Skip to the question field' : 'Skip to the content'}</a>
      <Header path={route.path} cta={!!route.cta} />
      <main id="main" tabIndex={-1}>
        <PageBoundary key={pathname}>
          <Suspense fallback={null}><Page /></Suspense>
        </PageBoundary>
      </main>
      {!route.locked && <Footer />}
      <LiveRegion />
    </div>
  )
}

