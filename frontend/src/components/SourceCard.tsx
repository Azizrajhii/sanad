import type { Source } from '../api'
import { Num } from './Brand'

/** What a source card says; the demo makes it a button, the other pages show it as it is. */
export const SourceContent = ({ source: s, open }: { source: Source; open?: boolean }) => (
  <>
    <Num n={s.id} open={open} />
    <span className="source-title" title={s.doc_title}>{s.doc_title}</span>
    <span className="source-meta meta" title={s.section}>Page {s.page}, paragraph {s.paragraph_index}{s.section && <> · {s.section}</>}</span>
    <span className="source-excerpt" dir="auto">{s.snippet}</span>
  </>
)
