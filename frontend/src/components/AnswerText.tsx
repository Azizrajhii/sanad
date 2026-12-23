import type { ReactNode } from 'react'
import type { Source } from '../api'

interface Props {
  text: string
  sources: Source[]
  streaming: boolean
  openId?: number // source currently shown in the viewer
  onCite: (s: Source, opener: HTMLElement) => void
}

/** Tiny markdown subset (paragraphs, bullet/numbered lists, **bold**) with [n] citations as pills. */
export function AnswerText({ text, sources, streaming, openId, onCite }: Props) {
  const pill = (n: number, key: string): ReactNode => {
    const src = sources.find((s) => s.id === n)
    // Inert placeholder with the same box until the source is known (sources arrive with the final event).
    if (!src) return <span key={key} className="cite-ph" aria-hidden>{n}</span>
    return (
      <button
        key={key}
        type="button"
        className="cite"
        data-open={openId === n}
        aria-current={openId === n || undefined}
        onClick={(e) => onCite(src, e.currentTarget)}
        title={`${src.doc_title}, page ${src.page}`}
        aria-label={`Source ${n}: ${src.doc_title}, page ${src.page}`}
      >
        {n}
      </button>
    )
  }

  const inline = (line: string, key: string): ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*|\[\d+(?:\s*,\s*\d+)*\])/g).map((part, i) => {
      const k = `${key}-${i}`
      if (/^\[[\d\s,]+\]$/.test(part)) return part.match(/\d+/g)!.map((n, j) => pill(Number(n), `${k}-${j}`))
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={k}>{part.slice(2, -2)}</strong>
      return part
    })

  const caret = <span key="caret" className="caret" aria-hidden />
  const lines = text.split('\n')
  const last = lines.findLastIndex((l) => l.trim())
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: ReactNode[] } | null = null
  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(<Tag key={`l${blocks.length}`}>{list.items}</Tag>)
    list = null
  }
  lines.forEach((raw, i) => {
    const line = raw.trim()
    const end = streaming && i === last && caret
    const bullet = /^([*\-•]|\d+[.)])\s+(.*)$/.exec(line)
    if (bullet) {
      const ordered = /\d/.test(bullet[1])
      if (!list || list.ordered !== ordered) {
        flush()
        list = { ordered, items: [] }
      }
      list.items.push(<li key={i}>{inline(bullet[2], `l${i}`)}{end}</li>)
      return
    }
    flush()
    if (line) blocks.push(<p key={`p${i}`}>{inline(line, `p${i}`)}{end}</p>)
  })
  flush()
  return <div className="answer-body" dir="auto">{blocks}</div>
}
