import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import type { ViewerTarget } from './PdfViewer'

/** Viewer title bar. Separate from PdfViewer so the loading fallback can show it before the pdf.js chunk arrives. */
export function ViewerHead({ target, status = `Page ${target.page}` }: { target: ViewerTarget; status?: string }) {
  return (
    <div className="viewer-head flex-none border-b border-rule bg-card ps-4 pe-1 pb-2">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-ui font-semibold" title={target.title}>{target.title}</p>
        <a href={target.url} target="_blank" rel="noopener" className="btn-icon" aria-label="Open PDF in a new tab">
          <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden />
        </a>
      </div>
      <p className="viewer-status flex flex-wrap items-center gap-x-4 text-meta">
        <span className="font-cite font-medium">{status}</span>
        {target.bboxes.length > 0 && (
          <span className="inline-flex items-center gap-1.5 font-ctl tracking-wide">
            <span className="hl-swatch" aria-hidden />
            <span>highlighted passage on page {target.page}</span>
          </span>
        )}
      </p>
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
    <div role="alert" className="grid justify-items-start p-4 text-ui">
      <p>{text}</p>
      <a href={url} target="_blank" rel="noopener" className="link">Open the PDF in a new tab</a>
    </div>
  )
}
