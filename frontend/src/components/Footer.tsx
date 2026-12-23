// The Docker build passes "#" when a URL is not set: treat it like empty, a link never points to "#".
const LINKS = [
  ['Portfolio', import.meta.env.VITE_PORTFOLIO_URL],
  ['Upwork', import.meta.env.VITE_UPWORK_URL],
].filter(([, url]) => url && url !== '#')

export function Footer() {
  return (
    <footer className="app-footer mt-auto pt-8 font-ctl text-meta tracking-wide text-ink-muted">
      <p className="pb-2 text-balance md:hidden">Answers come only from the documents. Check the cited sources.</p>
      <div className="flex flex-wrap items-center gap-x-6 border-t border-rule py-1">
        <p className="flex min-h-touch items-center">
          <span>Built by <span translate="no" className="font-semibold text-ink">Aziz Rajhi</span></span>
        </p>
        {LINKS.map(([label, url]) => (
          <a key={label} href={url} target="_blank" rel="noopener" className="link">
            {label}
            <span className="sr-only"> opens in a new tab</span>
          </a>
        ))}
      </div>
    </footer>
  )
}
