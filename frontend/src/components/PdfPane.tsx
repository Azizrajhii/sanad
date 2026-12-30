import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { documentUrl, type Collection } from '../api'
import { docById, pagePosters, poster } from '../data/documents'
import type { ViewerTarget } from './PdfViewer'
import { ViewerBoundary } from './ViewerBoundary'
import { PageLoading, ViewerCitation, ViewerProblem } from './ViewerHead'

// pdf.js is ~1 MB: loaded only when a document is really used. Loaded by hand and not with React.lazy, so the still
// image keeps its scroll position and focus until the viewer replaces it.
type Viewer = typeof import('./PdfViewer').PdfViewer
let loadedViewer: Viewer | undefined

export type PaneTarget = Omit<ViewerTarget, 'url'>

interface Props extends Pick<ComponentProps<Viewer>, 'marks' | 'textLayer' | 'zoom' | 'onStatus'> {
  target: PaneTarget
  collection?: Collection
  live: boolean // false: only the image of page 1
  onWake?: () => void // the visitor touched the still image
}

/** The PDF itself: a still image of page 1 first, then the live document, then the cited passage under it. */
export function PdfPane({ target, collection = 'demo', live, onWake, marks, ...viewer }: Props) {
  const [Viewer, setViewer] = useState(() => loadedViewer)
  const [failed, setFailed] = useState(false)
  const still = useRef<HTMLDivElement>(null)
  const start = useRef<{ top: number; focus: boolean }>(undefined)
  const doc = collection === 'demo' ? docById(target.docId) : undefined
  const posters = useMemo(() => doc && pagePosters(doc), [doc])

  const load = () => {
    setFailed(false)
    import('./PdfViewer').then(
      (m) => {
        loadedViewer = m.PdfViewer
        const el = still.current
        if (el) start.current = { top: el.scrollTop, focus: el === document.activeElement }
        setViewer(() => m.PdfViewer)
      },
      () => setFailed(true),
    )
  }
  useEffect(() => {
    if (live && !Viewer) load()
  }, [live])

  if (live && (Viewer || failed)) {
    const url = documentUrl(target.docId, collection)
    if (!Viewer) return <ViewerProblem url={url} text="The viewer hit a problem." onRetry={load} />
    return (
      <>
        <ViewerBoundary url={url}>
          {/* key: a new document gets a fresh viewer (page count, page size) */}
          <Viewer key={url} target={{ ...target, url }} posters={posters} marks={marks} start={start.current} {...viewer} />
        </ViewerBoundary>
        <ViewerCitation cite={target.cite} />
      </>
    )
  }
  return (
    <>
      <div
        ref={still}
        className="pdf-scroller min-h-0 flex-1 overflow-y-auto"
        tabIndex={0}
        role="region"
        aria-label={`${target.title}, pages`}
        onPointerDown={onWake}
        onWheel={onWake}
        onTouchStart={onWake}
        onFocus={onWake}
      >
        {doc ? (
          <img className="pdf-page pdf-poster" src={poster(doc.id)} alt={`First page of ${doc.title}`} width={1000} height={1414} loading="lazy" data-testid="pdf-poster" />
        ) : (
          <PageLoading />
        )}
      </div>
      <ViewerCitation cite={target.cite} />
    </>
  )
}
