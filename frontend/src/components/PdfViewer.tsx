import { useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ExternalLink, FileText } from 'lucide-react'
import type { BBox } from '../api'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export interface ViewerTarget {
  docId: string
  title: string
  url: string
  page: number
  bboxes: BBox[]
  nonce: number
}

const GAP = 12

export function PdfViewer({ target }: { target: ViewerTarget }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [numPages, setNumPages] = useState(0)
  const [width, setWidth] = useState(560)
  const [page0, setPage0] = useState({ w: 595, ratio: 842 / 595 })
  const [sized, setSized] = useState(false) // true once a real page size is known
  const [visible, setVisible] = useState(target.page)
  const file = useMemo(() => ({ url: target.url }), [target.url])

  const scale = width / page0.w
  const pageH = width * page0.ratio
  const stride = pageH + GAP

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.min(Math.max(el.clientWidth - 32, 240), 900)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Scroll to the cited passage when a citation is clicked (nonce) and keep it there while the layout settles
  // (drawer opening, page size arriving) — but never after the user has scrolled the viewer themselves.
  const lastNonce = useRef(target.nonce)
  const userMoved = useRef(false)
  const markUserMoved = () => {
    userMoved.current = true
  }
  useEffect(() => {
    const el = scroller.current
    if (!el || !numPages) return
    const isNew = lastNonce.current !== target.nonce
    lastNonce.current = target.nonce
    if (isNew) userMoved.current = false
    else if (userMoved.current) return
    const firstBox = target.bboxes[0]
    const y = (target.page - 1) * stride + (firstBox ? firstBox[1] * scale - 96 : 0)
    setVisible(target.page)
    // smooth only for a new citation in an already-open document; jump instantly while the document lays out
    requestAnimationFrame(() => el.scrollTo({ top: Math.max(0, y), behavior: isNew ? 'smooth' : 'instant' }))
  }, [target.nonce, numPages, sized, width]) // stride/scale derive from width/sized

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <FileText className="size-4 shrink-0 text-indigo-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{target.title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Page {Math.min(visible, numPages || visible)} {numPages ? `of ${numPages}` : ''} · highlighted passage on page {target.page}
          </p>
        </div>
        <a href={target.url} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100" aria-label="Open PDF in a new tab">
          <ExternalLink className="size-4" />
        </a>
      </div>
      <div
        ref={scroller}
        onScroll={(e) => setVisible(Math.floor((e.currentTarget.scrollTop + stride / 3) / stride) + 1)}
        onWheel={markUserMoved}
        onTouchStart={markUserMoved}
        onPointerDown={markUserMoved}
        onKeyDown={markUserMoved}
        className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] bg-slate-100 px-4 py-4 dark:bg-slate-900/60"
        data-testid="pdf-scroller"
      >
        <Document
          file={file}
          onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
          loading={<div className="mx-auto animate-pulse rounded bg-white dark:bg-slate-800" style={{ width, height: pageH }} />}
          error={<p className="p-6 text-center text-sm text-slate-500">This document could not be loaded.</p>}
        >
          {Array.from({ length: numPages }, (_, i) => {
            const n = i + 1
            const near = Math.abs(n - visible) <= 2 || n === target.page
            return (
              <div key={n} className="relative mx-auto bg-white shadow-sm ring-1 ring-slate-200 dark:ring-slate-700" style={{ width, height: pageH, marginBottom: GAP }} data-page={n}>
                {near && (
                  <Page
                    pageNumber={n}
                    width={width}
                    renderTextLayer={false}
                    renderAnnotationLayer={false}
                    loading=""
                    onLoadSuccess={(p) => {
                      const ratio = p.originalHeight / p.originalWidth
                      setPage0((cur) => (cur.w === p.originalWidth && cur.ratio === ratio ? cur : { w: p.originalWidth, ratio }))
                      setSized(true)
                    }}
                  />
                )}
                {n === target.page &&
                  target.bboxes.map((b, j) => (
                    <div
                      key={`${target.nonce}-${j}`}
                      data-testid="highlight"
                      className="sanad-highlight pointer-events-none absolute rounded-sm"
                      style={{ left: b[0] * scale - 3, top: b[1] * scale - 2, width: (b[2] - b[0]) * scale + 6, height: (b[3] - b[1]) * scale + 4 }}
                    />
                  ))}
              </div>
            )
          })}
        </Document>
      </div>
    </div>
  )
}
