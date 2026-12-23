import { FileText, Upload } from 'lucide-react'
import type { DocMeta } from '../api'

const LANG: Record<string, string> = { fr: 'Français', en: 'English', 'fr/en': 'Français and English', ar: 'العربية' }

interface Props {
  docs: DocMeta[] | null
  failed: boolean
  isSession: boolean
  openDocId?: string
  onOpen: (d: DocMeta) => void
  onUpload: (opener: HTMLElement) => void
  onRetry: () => void
}

/** A still of the payoff: a page with a citation numeral and its passage marked. */
function DeskFigure() {
  const line = (y: number, w: number) => <rect key={y} x="22" y={y} width={w} height="4" fill="var(--neutral-300)" />
  return (
    <svg viewBox="0 0 184 240" className="desk-figure h-60 w-46 shrink-0" aria-hidden>
      <rect x="0.5" y="0.5" width="183" height="239" fill="var(--color-pdf-page)" stroke="var(--color-pdf-edge)" />
      <rect x="22" y="24" width="84" height="7" fill="var(--neutral-600)" />
      {line(46, 140)}
      {line(58, 132)}
      {line(70, 88)}
      <rect x="116" y="64" width="16" height="16" rx="2" fill="var(--primary-100)" stroke="var(--primary-800)" />
      <path d="M121.4 69.8a2.7 2.7 0 1 1 4.6 2l-4.6 4.2h5.2" fill="none" stroke="var(--primary-800)" strokeWidth="1.5" />
      <path d="M18 97h148v14H18zM18 112h148v14H18zM18 127h92v14H18z" fill="var(--color-pdf-marker)" />
      <path d="M22 102h140v4H22zM22 117h136v4H22zM22 132h84v4H22z" fill="var(--neutral-800)" />
      {line(158, 140)}
      {line(170, 124)}
      {line(182, 136)}
      {line(194, 60)}
    </svg>
  )
}

export function DocumentsList({ docs, failed, isSession, openDocId, onOpen, onUpload, onRetry }: Props) {
  const upload = (className: string) => (
    <button type="button" onClick={(e) => onUpload(e.currentTarget)} className={`btn ${className}`}>
      <Upload className="size-5" strokeWidth={1.75} aria-hidden /> Try your own PDF
    </button>
  )
  return (
    <div className="@container h-full overflow-y-auto">
      {!openDocId && (
        <div className="desk flex flex-col gap-4 border-b border-rule p-4 @min-[440px]:flex-row @min-[440px]:items-center @min-[440px]:gap-6 @min-[440px]:py-6">
          <DeskFigure />
          <p className="max-w-80 font-head text-display text-balance">Click a citation number in an answer to open its page here, with the passage marked.</p>
        </div>
      )}
      <p className="px-4 pt-4 pb-3 text-ui text-ink-muted text-pretty">
        {isSession ? 'Your uploaded document. It is temporary and deleted after 1 hour.' : 'Sanad answers only from these documents of the fictional company Nova Systems.'}
      </p>
      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 px-4 pb-4 text-ui">
          <p className="text-err">Couldn’t load the document list.</p>
          <button type="button" onClick={onRetry} className="btn">Retry</button>
        </div>
      )}
      {docs?.length === 0 && (
        <div className="flex flex-wrap items-center gap-3 px-4 pb-4 text-ui">
          <p>No document yet.</p>
          {upload('')}
        </div>
      )}
      {docs === null && !failed && (
        <div role="status" aria-label="Loading documents">
          {[3, 2, 3, 2].map((w, i) => (
            <div key={i} className="row doc-row">
              <span className="size-5 bg-well" />
              <span className="grid gap-2">
                <span className={`h-4 bg-well ${w === 3 ? 'w-3/4' : 'w-2/3'}`} />
                <span className="h-3 w-1/3 bg-well" />
              </span>
            </div>
          ))}
        </div>
      )}
      <ul>
        {docs?.map((d) => (
          <li key={d.doc_id}>
            <button type="button" onClick={() => onOpen(d)} className="row doc-row" aria-current={d.doc_id === openDocId || undefined}>
              <FileText className="size-5 text-ink-muted" strokeWidth={1.75} aria-hidden />
              <span className="grid min-w-0 gap-0.5">
                <span className="line-clamp-2 leading-snug font-semibold wrap-anywhere" title={d.title}>{d.title}</span>
                <span className="flex gap-4 font-ctl text-meta tracking-wide text-ink-muted tabular-nums">
                  <span>{d.pages === 1 ? '1 page' : `${d.pages} pages`}</span>
                  <span>{LANG[d.language] ?? d.language}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="border-t border-rule p-4 md:hidden">{docs?.length !== 0 && upload('w-full')}</div>
    </div>
  )
}
