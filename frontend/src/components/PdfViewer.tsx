import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { BBox, Source } from '../api'
import { PageLoading, ViewerCitation, ViewerHead, ViewerProblem } from './ViewerHead'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export interface ViewerTarget {
  docId: string
  title: string
  url: string
  page: number
  bboxes: BBox[]
  nonce: number
  cite?: Source // the citation that opened it
  citeKey?: string // `${message id}:${source id}`
}

// GAP, the "- 32" (2 x --pdf-pad) and the "- 96" below are one geometry with the .pdf-scroller CSS: change them together.
const GAP = 12

// A box covers a whole paragraph; ~15pt per line gives the strips the marker is drawn in.
const lineCount = (b: BBox) => Math.min(Math.max(Math.round((b[3] - b[1]) / 15), 1), 12)

interface PdfPageProps {
  n: number
  width: number
  onPainted: (n: number, width: number) => void
  onSize: (width: number, ratio: number) => void
}

function PdfPage({ n, width, onPainted, onSize }: PdfPageProps) {
  useEffect(() => () => onPainted(n, 0), [n, onPainted]) // scrolled far away: its canvas is gone
  const done = () => onPainted(n, width)
  return (
    // react-pdf suspends while a page loads. Without a boundary here the whole viewer is hidden for a moment and loses its scroll position.
    <Suspense fallback={null}>
      <Page
        pageNumber={n}
        width={width}
        renderTextLayer={false}
        renderAnnotationLayer={false}
        loading=""
        onLoadSuccess={(p) => onSize(p.originalWidth, p.originalHeight / p.originalWidth)}
        onRenderSuccess={done}
        onRenderError={done} // nothing more will come: show the mark anyway
      />
    </Suspense>
  )
}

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
    requestAnimationFrame(() => el.scrollTo({ top: Math.max(0, y), behavior: isNew ? window.Motion.scrollBehavior(true) : 'instant' }))
  }, [target.nonce, numPages, sized, width]) // stride/scale derive from width/sized

  // The marker stroke: drawn once per citation click, when the scroll has landed and the cited page is painted at this width.
  // Re-centring and resizing keep the same highlight nodes, so they never redraw it.
  const [settled, setSettled] = useState(target.nonce) // the first open jumps: nothing to wait for
  const [painted, setPainted] = useState<Record<number, number>>({}) // page -> width of its finished canvas
  const onPainted = useCallback((n: number, w: number) => setPainted((cur) => ({ ...cur, [n]: w })), [])
  useEffect(() => {
    if (!numPages || settled === target.nonce) return
    return window.Motion.whenScrollSettled(scroller.current!, () => setSettled(target.nonce))
  }, [target.nonce, numPages])
  const pagePainted = painted[target.page] === width
  const ready = pagePainted && settled === target.nonce
  useEffect(() => {
    if (ready) return window.Motion.drawHighlights(scroller.current!)
  }, [ready, target.nonce])

  return (
    <div className="viewer flex h-full min-h-0 flex-col">
      <ViewerHead target={target} status={numPages ? `Page ${Math.min(visible, numPages)} of ${numPages}` : undefined} />
      <div
        ref={scroller}
        onScroll={(e) => setVisible(Math.floor((e.currentTarget.scrollTop + stride / 3) / stride) + 1)}
        onWheel={markUserMoved}
        onTouchStart={markUserMoved}
        onPointerDown={markUserMoved}
        onKeyDown={markUserMoved}
        tabIndex={0}
        role="region"
        aria-label={`${target.title}, pages`}
        className="pdf-scroller min-h-0 flex-1 overflow-y-auto"
        data-testid="pdf-scroller"
      >
        <Suspense fallback={<PageLoading style={{ width, height: pageH }} />}>
          <Document
            file={file}
            onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
            loading={<PageLoading style={{ width, height: pageH }} />}
            error={<ViewerProblem url={target.url} text="This document could not be loaded." />}
          >
            {Array.from({ length: numPages }, (_, i) => {
              const n = i + 1
              const near = Math.abs(n - visible) <= 2 || n === target.page
              return (
                <div key={n} className="pdf-page" data-painted={painted[n] === width} style={{ width, height: pageH, marginBottom: GAP }} data-page={n}>
                  {near && (
                    <PdfPage
                      n={n}
                      width={width}
                      onPainted={onPainted}
                      onSize={(w, ratio) => {
                        setPage0((cur) => (cur.w === w && cur.ratio === ratio ? cur : { w, ratio }))
                        setSized(true)
                      }}
                    />
                  )}
                  {n === target.page &&
                    target.bboxes.map((b, j) => {
                      const lines = lineCount(b)
                      return (
                        // The box has its final size from the first frame; only the strips inside are drawn (motion.css).
                        <div
                          key={`${target.nonce}-${j}`}
                          data-testid="highlight"
                          data-drawn={window.Motion.reduced()}
                          className="hl"
                          style={{ '--n': lines, left: b[0] * scale - 3, top: b[1] * scale - 2, width: (b[2] - b[0]) * scale + 6, height: (b[3] - b[1]) * scale + 4 } as CSSProperties}
                        >
                          {Array.from({ length: lines }, (_, k) => <span key={k} className="hl-line" style={{ '--i': k } as CSSProperties} />)}
                        </div>
                      )
                    })}
                </div>
              )
            })}
          </Document>
        </Suspense>
      </div>
      <ViewerCitation cite={target.cite} />
    </div>
  )
}
