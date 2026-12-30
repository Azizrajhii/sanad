import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Menu, Moon, SquarePen, Sun } from 'lucide-react'
import { toggleTheme, useDark } from '../ui'
import { NameAr } from './Brand'
import { External, LINKS, NAV } from './Footer'

/** The phone header's "New chat" lives outside the demo page: it tells it with this event. */
export const NEW_CHAT = 'sanad:new-chat'
const newChat = () => window.dispatchEvent(new Event(NEW_CHAT))

function ThemeButton({ row }: { row?: boolean }) {
  const dark = useDark()
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  const Icon = dark ? Sun : Moon
  return (
    <button type="button" onClick={toggleTheme} className={row ? 'menu-row' : 'btn btn-icon btn-quiet wide-only'} aria-label={row ? undefined : label} title={row ? undefined : label}>
      <Icon aria-hidden />{row && label}
    </button>
  )
}

export function Header({ path, cta }: { path: string; cta: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  // The phone sheet and the menu start right under the header.
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const current = (to: string) => (path === to ? 'page' : to === '/documents' && path.startsWith('/documents/') ? 'true' : undefined)
  return (
    <header ref={ref} className="site-header">
      <div className="header-row">
        <Link to="/" className="wordmark" translate="no" aria-current={path === '/' ? 'page' : undefined}>
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>Sanad</span> <NameAr />
        </Link>
        <nav className="site-nav wide-only" aria-label="Main">
          {NAV.map(([to, label]) => <Link key={to} to={to} aria-current={current(to)}>{label}</Link>)}
        </nav>
        <ThemeButton />
        {cta && <Link to="/demo" className="btn nav-cta">Try the live demo</Link>}
        {path === '/demo' && <button type="button" className="btn narrow-only header-new" onClick={newChat}>New chat</button>}
        <button type="button" className="btn btn-icon btn-quiet narrow-only" popoverTarget="site-menu" aria-label="Menu"><Menu aria-hidden /></button>
      </div>
      <div ref={menu} id="site-menu" popover="auto" className="site-menu" onClick={(e) => (e.target as Element).closest('a') && menu.current!.hidePopover()}>
        {path === '/demo' && (
          <button type="button" className="menu-row" onClick={() => (menu.current!.hidePopover(), newChat())}><SquarePen aria-hidden />New chat</button>
        )}
        <nav aria-label="Menu">
          {NAV.map(([to, label]) => <Link key={to} to={to} className="menu-row" aria-current={current(to)}>{label}</Link>)}
        </nav>
        <ThemeButton row />
        {LINKS.slice(0, 2).map(([label, href]) => <External key={label} href={href} className="menu-row">{label}</External>)}
      </div>
    </header>
  )
}
