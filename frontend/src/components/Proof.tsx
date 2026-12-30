import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Source } from '../api'
import { Num } from './Brand'

/** Recorded answer text with its citation numbers as marks. */
export function RecordedAnswer({ text, lang, plain }: { text: string; lang?: string; plain?: boolean }) {
  return (
    <p dir="auto" lang={lang}>
      {text.split(/( ?\[\d+\][.,]?)/).map((part, i) => {
        const [, n, after] = /\[(\d+)\](.?)/.exec(part) ?? []
        if (!n) return part
        return <span key={i} className="whitespace-nowrap"> {plain ? <span className="ref">[{n}]</span> : <Num n={Number(n)} />}{after && <span className={plain ? undefined : 'cite-after'}>{after}</span>}</span>
      })}
    </p>
  )
}

/** The marker over a cited paragraph. The text stays above it (motion.css). */
export const Mark = () => <span className="mark" aria-hidden><span style={{ '--i': 0 } as object} /><span style={{ '--i': 1 } as object} /><span style={{ '--i': 2 } as object} /></span>

export const Passage = ({ n, children, lang }: { n: number; children: ReactNode; lang?: string }) => (
  <p className="passage" lang={lang}>{children}<Mark /><span className="tab" aria-hidden>{n}</span></p>
)

/** Opens the reader at the passage and draws the marker there. */
export const PassageLink = ({ source, children, ...props }: { source: Source; children: ReactNode; className?: string; 'aria-label'?: string; 'data-open'?: boolean }) => (
  <Link to={`/documents/${source.doc_id}?page=${source.page}`} state={{ source }} {...props}>{children}</Link>
)

export interface LedgerRow { value: string; label: string; note?: string[] }
export const Ledger = ({ rows }: { rows: LedgerRow[] }) => (
  <dl className="ledger">
    {rows.map((r) => (
      <div key={r.label}>
        <dt>{r.label}</dt>
        <dd className="ledger-value">{r.value}</dd>
        {r.note && <dd className="ledger-note meta">{r.note.map((n) => <span key={n}>{n}</span>)}</dd>}
      </div>
    ))}
  </dl>
)
