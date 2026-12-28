import { ArrowUpRight, ShieldCheck } from 'lucide-react'

// The Docker build passes "#" when a URL is not set: treat it like empty, a link never points to "#".
const LINKS = [
  ['Portfolio', import.meta.env.VITE_PORTFOLIO_URL],
  ['Upwork', import.meta.env.VITE_UPWORK_URL],
].filter(([, url]) => url && url !== '#')

export function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-4 text-xs text-(--muted)">
      <p className="flex items-center gap-1.5">
        <ShieldCheck className="size-3.5 flex-none text-(--green)" aria-hidden /> Answers come only from the documents. Check the cited sources.
      </p>
      <div className="flex flex-wrap items-center gap-x-4">
        <p>Built by <b translate="no" className="font-semibold text-(--text)">Aziz Rajhi</b></p>
        {LINKS.map(([label, url]) => (
          <a key={label} href={url} target="_blank" rel="noopener" className="link min-w-(--touch)">
            {label}
            <ArrowUpRight className="size-3" aria-hidden />
            <span className="sr-only"> opens in a new tab</span>
          </a>
        ))}
      </div>
    </footer>
  )
}
