import { Link } from 'react-router'
import { NameAr } from './Brand'

// The Docker build passes "#" when a URL is not set: treat it like empty, a link never points to "#".
const url = (value: string | undefined, fallback: string) => (value && value !== '#' ? value : fallback)
export const LINKS = [
  ['Portfolio', url(import.meta.env.VITE_PORTFOLIO_URL, 'https://azizrajhii.github.io')],
  ['Upwork', url(import.meta.env.VITE_UPWORK_URL, 'https://www.upwork.com/freelancers/~0133b594276e5c594c')],
  ['Code', 'https://github.com/Azizrajhii/sanad'],
] as const
export const NAV = [['/demo', 'Live demo'], ['/documents', 'Documents'], ['/how-it-works', 'How it works'], ['/evaluation', 'Evaluation']] as const

export const External = ({ href, children, className = 'link' }: { href: string; children: string; className?: string }) => (
  <a href={href} target="_blank" rel="noopener" className={className}>{children}<span className="sr-only"> opens in a new tab</span></a>
)

const Credits = () => (
  <div className="footer-credits">
    <p>Built by <b translate="no">Aziz Rajhi</b></p>
    {LINKS.map(([label, href]) => <External key={label} href={href}>{label}</External>)}
  </div>
)

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page">
        <div className="footer-name">
          <p><NameAr /> (sanad) means support — and in Arabic scholarship, the chain of sources behind a statement.</p>
          <p className="meta">The company and its documents are fictional.</p>
        </div>
        <nav aria-label="Footer">{NAV.map(([to, label]) => <Link key={to} to={to} className="link">{label}</Link>)}</nav>
        <Credits />
      </div>
    </footer>
  )
}

/** One line for /demo, which has no page end. */
export const DemoFooter = ({ className }: { className: string }) => (
  <footer className={`demo-footer meta ${className}`}>
    <p>Sanad is built to answer from the documents only. Check the cited sources.</p>
    <Credits />
  </footer>
)
