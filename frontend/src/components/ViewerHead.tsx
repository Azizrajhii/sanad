import type { ReactNode } from 'react'
import { ExternalLink, FileText } from 'lucide-react'
import type { ViewerTarget } from './PdfViewer'

/** Viewer title bar. Separate from PdfViewer so the loading fallback can show it before the pdf.js chunk arrives. */
export function ViewerHead({ target, status = `Page ${target.page}` }: { target: ViewerTarget; status?: string }) {
  return (
    <div className="viewer-head">
      <span className="viewer-icon"><FileText className="size-4" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold" title={target.title}>{target.title}</p>
        <p className="meta">{status}</p>
      </div>
      <a href={target.url} target="_blank" rel="noopener" className="btn btn-icon" aria-label="Open PDF in a new tab" title="Open PDF in a new tab">
        <ExternalLink className="size-4" aria-hidden />
      </a>
    </div>
  )
}

/** The citation that opened the viewer, under the page. */
export function ViewerCitation({ cite }: { cite: ViewerTarget['cite'] }) {
  if (!cite) return null
  return (
    <div className="viewer-cite">
      <p className="label flex items-center gap-2"><span className="cite-mini">{cite.id}</span> Selected citation</p>
      {cite.section && <p className="mt-1.5 truncate text-[13px] font-semibold" title={cite.section}>{cite.section}</p>}
      <p className="meta first-letter:uppercase">highlighted passage on page {cite.page}<span className="sep"> paragraph {cite.paragraph_index}</span></p>
    </div>
  )
}

/** White A4 sheet shown while the viewer or the document loads. */
export function PageLoading({ style }: { style?: React.CSSProperties }): ReactNode {
  return (
    <div className="pdf-page pdf-loading aspect-[595/842]" style={style}>
      <p>Opening the document…</p>
    </div>
  )
}

export function ViewerProblem({ url, text }: { url: string; text: string }) {
  return (
    <div role="alert" className="grid justify-items-start p-5 text-sm">
      <p>{text}</p>
      <a href={url} target="_blank" rel="noopener" className="link">Open the PDF in a new tab</a>
    </div>
  )
}
