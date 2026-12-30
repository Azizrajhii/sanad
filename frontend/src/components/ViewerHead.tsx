import type { CSSProperties } from 'react'
import { CircleAlert, RotateCcw } from 'lucide-react'
import type { Source } from '../api'
import { Num } from './Brand'
import { External } from './Footer'

/** The citation that opened the viewer, under the page. On phones it repeats the passage in a readable size. */
export function ViewerCitation({ cite }: { cite?: Source }) {
  if (!cite) return null
  return (
    <div className="viewer-cite">
      <Num n={cite.id} open />
      <div className="min-w-0">
        {cite.section && <p className="viewer-section" title={cite.section}>{cite.section}</p>}
        <p className="meta first-letter:uppercase">highlighted passage on page {cite.page}, paragraph {cite.paragraph_index}</p>
        <p className="viewer-excerpt" dir="auto">{cite.snippet}</p>
      </div>
    </div>
  )
}

/** White A4 sheet, or the page's own image, shown while the document loads. */
export const PageLoading = ({ style, image }: { style?: CSSProperties; image?: string }) => (
  <div className="pdf-page pdf-loading aspect-[595/842]" style={style}>
    {image ? <img src={image} alt="" className="page-image" /> : <p>Opening the document…</p>}
  </div>
)

export function ViewerProblem({ url, text, onRetry }: { url: string; text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="answer-error viewer-problem">
      <h3 className="title"><CircleAlert aria-hidden /> {text}</h3>
      <div className="actions">
        {onRetry && <button type="button" className="btn" onClick={onRetry}><RotateCcw aria-hidden /> Retry</button>}
        <External href={url}>Open the PDF in a new tab</External>
      </div>
    </div>
  )
}
