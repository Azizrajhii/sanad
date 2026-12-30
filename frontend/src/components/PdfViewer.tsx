import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { BBox, Source } from '../api'
import { PageLoading, ViewerProblem } from './ViewerHead'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export interface ViewerTarget {
  docId: string
  title: string
  url: string
  page: number
  bboxes: BBox[]
  focusBox?: BBox // scroll here when there is no citation to mark (a search match)
  nonce: number
  cite?: Source // the citation that opened it
  citeKey?: string // `${message id}:${source id}`
}

/** A search match: outlined, never drawn or coloured like a citation. */
export interface Mark {
  page: number
  rects: BBox[]
  current: boolean
}

interface Props {
  target: ViewerTarget
  posters?: string[] // one image per page, shown until the page is painted
  marks?: Mark[]
  textLayer?: boolean
  zoom?: number
  onStatus?: (page: number, pages: number) => void
  start?: { top: number; focus: boolean } // where the visitor was on the still image that this viewer replaces
}

// GAP, the "- 32" (2 x --pdf-pad) and the "- 96" below are one geometry with the .pdf-scroller CSS: change them together.
const GAP = 12

// A box covers a whole paragraph; ~15pt per line gives the strips the marker is drawn in.
const lineCount = (b: BBox) => Math.min(Math.max(Math.round((b[3] - b[1]) / 15), 1), 12)

interface PdfPageProps {
  n: number
  width: number
  textLayer: boolean
  onPainted: (n: number, width: number) => void
  onSize: (width: number, ratio: number) => void
}

function PdfPage({ n, width, textLayer, onPainted, onSize }: PdfPageProps) {
  useEffect(() => () => onPainted(n, 0), [n, onPainted]) // scrolled far away: its canvas is gone
  const done = () => onPainted(n, width)
  return (
    // react-pdf suspends while a page loads. Without a boundary here the whole viewer is hidden for a moment and loses its scroll position.
    <Suspense fallback={null}>
      <Page
        pageNumber={n}
        width={width}
        renderTextLayer={textLayer}
        renderAnnotationLayer={false}
        loading=""
        onLoadSuccess={(p) => onSize(p.originalWidth, p.originalHeight / p.originalWidth)}
        onRenderSuccess={done}
        onRenderError={done} // nothing more will come: show the mark anyway
      />
    </Suspense>
  )
}

export function PdfViewer({ target, posters, marks, textLayer = false, zoom = 1, onStatus, start }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [numPages, setNumPages] = useState(0)
  const [fit, setFit] = useState(560)
  const width = fit * zoom
  const [page0, setPage0] = useState({ w: 595, ratio: 842 / 595 })
  const [sized, setSized] = useState(false) // true once a real page size is known
  const [visible, setVisible] = useState(target.page)
  const file = useMemo(() => ({ url: target.url }), [target.url])

  const scale = width / page0.w
  const pageH = width * page0.ratio
  const stride = pageH + GAP

  // Measured before the first paint, so the page takes the size of its still image at once.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const measure = () => setFit(Math.min(Math.max(el.clientWidth - 32, 240), 900))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (start?.focus) el.focus({ preventScroll: true })
    return () => ro.disconnect()
  }, [])

  // Scroll to the cited passage when a citation is clicked (nonce) and keep it there while the layout settles
  // (drawer opening, page size arriving) — but never after the user has scrolled the viewer themselves.
  const lastNonce = useRef(target.nonce)
  const userMoved = useRef(!!start?.top)
  const placed = useRef(false)
  const markUserMoved = () => {
    userMoved.current = true
  }
  useEffect(() => {
    const el = scroller.current
    if (!el || !numPages) return
    if (start?.top && target.nonce === lastNonce.current && !placed.current) el.scrollTop = start.top
    placed.current = true
    const isNew = lastNonce.current !== target.nonce
    lastNonce.current = target.nonce
    if (isNew) userMoved.current = false
    else if (userMoved.current) return
    const firstBox = target.bboxes[0] ?? target.focusBox
    const y = (target.page - 1) * stride + (firstBox ? firstBox[1] * scale - 96 : 0)
    setVisible(target.page)
    const x = target.focusBox && zoom > 1 ? target.focusBox[0] * scale - 48 : undefined
    // smooth only for a new citation in an already-open document; jump instantly while the document lays out
    requestAnimationFrame(() => el.scrollTo({ top: Math.max(0, y), left: x, behavior: isNew && target.cite ? window.Motion.scrollBehavior(true) : 'instant' }))
  }, [target.nonce, numPages, sized, width]) // stride/scale derive from width/sized

  const shown = Math.min(visible, numPages)
  useEffect(() => {
    if (numPages) onStatus?.(shown, numPages)
  }, [shown, numPages])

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
        data-zoomed={zoom > 1 || undefined}
        data-testid="pdf-scroller"
      >
        <Suspense fallback={<PageLoading style={{ width, height: pageH }} image={posters?.[target.page - 1]} />}>
          <Document
            file={file}
            onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
            loading={<PageLoading style={{ width, height: pageH }} image={posters?.[target.page - 1]} />}
            error={<ViewerProblem url={target.url} text="This document could not be loaded." />}
          >
            {Array.from({ length: numPages }, (_, i) => {
              const n = i + 1
              const near = Math.abs(n - visible) <= 2 || n === target.page
              return (
                <div key={n} className="pdf-page" data-painted={painted[n] === width} style={{ width, height: pageH, marginBottom: GAP }} data-page={n}>
                  {near && posters && painted[n] !== width && <img src={posters[i]} alt="" className="page-image" />}
                  {near && (
                    <PdfPage
                      n={n}
                      width={width}
                      textLayer={textLayer}
                      onPainted={onPainted}
                      onSize={(w, ratio) => {
                        setPage0((cur) => (cur.w === w && cur.ratio === ratio ? cur : { w, ratio }))
                        setSized(true)
                      }}
                    />
                  )}
                  {marks?.map((m, k) =>
                    m.page === n && m.rects.map((b, j) => (
                      <div
                        key={`${k}-${j}`}
                        data-testid="find-hit"
                        className="find-hit"
                        data-current={m.current || undefined}
                        style={{ left: b[0] * scale - 2, top: b[1] * scale - 1, width: (b[2] - b[0]) * scale + 4, height: (b[3] - b[1]) * scale + 2 }}
                      />
                    )),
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
                          {j === 0 && target.cite && <span className="tab">{target.cite.id}</span>}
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
  )
}
