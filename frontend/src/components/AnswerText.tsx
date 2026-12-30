import type { ReactNode } from 'react'
import type { Source } from '../api'

interface Props {
  text: string
  sources: Source[]
  streaming: boolean
  openId?: number // source currently shown in the viewer
  onCite: (s: Source, opener: HTMLElement) => void
}

// **bold**, or one [n] with the word before it and the punctuation after it. That unit stays on one line
// (a no-break space does not hold a pill); further citations are units of their own, so a long run can wrap.
const CHUNKS = /(\*\*[^*]+\*\*|(?:[^\s[\]*]{1,30} ?|(?<=[^\s\]]) )?\[\d+\][.,;:!?…)»]*)/g
const CITED = /^(.*)\[(\d+)\](.*)$/

/** One [n] per source, never alone in bold, and always a space between bold text and its citation (that space holds the pill). */
const normalize = (line: string) =>
  line
    .replace(/\[(\d+(?:\s*,\s*\d+)+)\]/g, (_, ids: string) => ids.split(',').map((n) => `[${n.trim()}]`).join(''))
    .replace(/\*\*((?:\s*\[\d+\])+)\*\*/g, '$1')
    .replace(/(\*\*[^*]+\*\*)(?=\[\d+\])/g, '$1 ')

/** While streaming, bold that is still open is shown as bold instead of raw asterisks. */
const closeBold = (line: string) => {
  const open = line.replace(/\*+$/, '')
  return open.split('**').length % 2 ? open : `${open}**`
}

/** The first letter of the text is Arabic. */
const ARABIC_FIRST = /^\P{L}*\p{Script=Arabic}/u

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
        data-open={openId === n || undefined}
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
    line.split(CHUNKS).map((part, i) => {
      const k = `${key}-${i}`
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={k}>{inline(part.slice(2, -2), k)}</strong>
      const [, word, id, after] = CITED.exec(part) ?? []
      if (id) return <span key={k} className="whitespace-nowrap">{word}{pill(Number(id), k)}{after && <span className="cite-after">{after}</span>}</span>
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
    const rich = (t: string) => inline(normalize(end ? closeBold(t) : t), `b${i}`)
    const bullet = /^([*\-•]|\d+[.)])\s+(.*)$/.exec(line)
    if (bullet) {
      const ordered = /\d/.test(bullet[1])
      if (!list || list.ordered !== ordered) {
        flush()
        list = { ordered, items: [] }
      }
      list.items.push(<li key={i}>{rich(bullet[2])}{end}</li>)
      return
    }
    flush()
    if (line) blocks.push(<p key={`p${i}`}>{rich(line)}{end}</p>)
  })
  flush()
  return <div className="answer-body" dir="auto" lang={ARABIC_FIRST.test(text) ? 'ar' : undefined}>{blocks}</div>
}
