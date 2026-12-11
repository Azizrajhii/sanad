import type { ReactNode } from 'react'
import type { Source } from '../api'

interface Props {
  text: string
  sources: Source[]
  onCite: (s: Source) => void
}

/** Tiny markdown subset (paragraphs, bullet/numbered lists, **bold**) with [n] citations as pills. */
export function AnswerText({ text, sources, onCite }: Props) {
  const inline = (line: string, key: string): ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((part, i) => {
      const k = `${key}-${i}`
      const cite = /^\[(\d+)\]$/.exec(part)
      if (cite) {
        const n = Number(cite[1])
        const src = sources.find((s) => s.id === n)
        return (
          <button
            key={k}
            type="button"
            disabled={!src}
            onClick={() => src && onCite(src)}
            title={src ? `${src.doc_title} — page ${src.page}` : undefined}
            aria-label={src ? `Source ${n}: ${src.doc_title}, page ${src.page}` : `Source ${n}`}
            className="ml-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-full bg-indigo-100 px-1.5 align-middle text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:cursor-default disabled:opacity-60 disabled:hover:bg-indigo-100 disabled:hover:text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
          >
            {n}
          </button>
        )
      }
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={k}>{part.slice(2, -2)}</strong>
      return part
    })

  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    const n = blocks.length
    blocks.push(
      <Tag key={`l${n}`} className={`my-2 space-y-1.5 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'} marker:text-slate-400`}>
        {list.items.map((it, i) => (
          <li key={i}>{inline(it, `l${n}-${i}`)}</li>
        ))}
      </Tag>,
    )
    list = null
  }
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    const bullet = /^([*\-•]|\d+[.)])\s+(.*)$/.exec(line)
    if (bullet) {
      const ordered = /\d/.test(bullet[1])
      if (!list || list.ordered !== ordered) {
        flush()
        list = { ordered, items: [] }
      }
      list.items.push(bullet[2])
      return
    }
    flush()
    if (line) blocks.push(<p key={`p${i}`} className="my-2 first:mt-0 last:mb-0">{inline(line, `p${i}`)}</p>)
  })
  flush()
  return <div className="leading-relaxed">{blocks}</div>
}
