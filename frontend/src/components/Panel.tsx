import { Suspense, lazy, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { FileText, PanelRight, X } from 'lucide-react'
import type { ViewerTarget } from './PdfViewer'
import { ViewerBoundary } from './ViewerBoundary'
import { PageLoading, ViewerCitation, ViewerHead } from './ViewerHead'

// pdf.js is ~1 MB: load it only when a document is first opened.
const PdfViewer = lazy(() => import('./PdfViewer').then((m) => ({ default: m.PdfViewer })))

export type Tab = 'docs' | 'viewer'
const LABEL: Record<Tab, string> = { docs: 'Documents', viewer: 'Viewer' }
const ICON = { docs: FileText, viewer: PanelRight }

interface Props {
  tab: Tab
  onTab: (t: Tab) => void
  target: ViewerTarget | null
  count?: number // documents in the collection
  onClose?: () => void // sheet only
  children: ReactNode // the document list
}

export function Panel({ tab, onTab, target, count, onClose, children }: Props) {
  // Fade between tabs, but show the first panel at once.
  const first = useRef<Tab | null>(tab)
  if (first.current !== tab) first.current = null

  function onKeyDown(e: KeyboardEvent) {
    const to: Tab | undefined = e.key === 'Home' ? 'docs' : e.key === 'End' ? 'viewer' : /^Arrow(Left|Right)$/.test(e.key) ? (tab === 'docs' ? 'viewer' : 'docs') : undefined
    if (!to || (to === 'viewer' && !target)) return
    e.preventDefault()
    onTab(to)
    document.getElementById(`tab-${to}`)?.focus()
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="panel-bar">
        <div className="flex gap-5" role="tablist" aria-label="Documents and viewer" onKeyDown={onKeyDown}>
          {(['docs', 'viewer'] as const).map((t) => {
            const Icon = ICON[t]
            return (
            <button
              key={t}
              id={`tab-${t}`}
              type="button"
              role="tab"
              className="panel-tab"
              aria-selected={tab === t}
              aria-controls={tab === t ? `panel-${t}` : undefined}
              tabIndex={tab === t ? 0 : -1}
              disabled={t === 'viewer' && !target}
              onClick={() => onTab(t)}
            >
              <Icon className="size-4" aria-hidden /> {LABEL[t]}
              {t === 'docs' && !!count && <span className="panel-count" aria-hidden>{String(count).padStart(2, '0')}</span>}
            </button>
            )
          })}
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-icon ms-auto" aria-label="Close panel">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <div key={tab} id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-h-0 flex-1" style={first.current ? { animation: 'none' } : undefined}>
        {tab === 'viewer' && target ? (
          <ViewerBoundary url={target.url}>
            <Suspense
              fallback={
                <div className="viewer flex h-full flex-col">
                  <ViewerHead target={target} />
                  <div className="pdf-scroller min-h-0 flex-1 overflow-hidden"><PageLoading /></div>
                  <ViewerCitation cite={target.cite} />
                </div>
              }
            >
              {/* key: a new document gets a fresh viewer (page count, page size) */}
              <PdfViewer key={target.url} target={target} />
            </Suspense>
          </ViewerBoundary>
        ) : (
          children
        )}
      </div>
    </div>
  )
}
