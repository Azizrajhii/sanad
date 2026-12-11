import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, FileText, FolderOpen, X } from 'lucide-react'
import { documentUrl, fetchDocuments, type Collection, type DocMeta, type Source } from './api'
import { useChat } from './useChat'
import { Header } from './components/Header'
import { EmptyState } from './components/EmptyState'
import { Message } from './components/Message'
import { Composer } from './components/Composer'
import { DocumentsList } from './components/DocumentsList'
import { UploadDialog } from './components/UploadDialog'
import type { ViewerTarget } from './components/PdfViewer'
import { ViewerBoundary } from './components/ViewerBoundary'

// pdf.js is ~1 MB: load it only when a document is first opened.
const PdfViewer = lazy(() => import('./components/PdfViewer').then((m) => ({ default: m.PdfViewer })))

const PORTFOLIO_URL = import.meta.env.VITE_PORTFOLIO_URL || '#'
const UPWORK_URL = import.meta.env.VITE_UPWORK_URL || '#'

type Tab = 'docs' | 'viewer'

export default function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [collection, setCollection] = useState<Collection>('demo')
  const [sessionDoc, setSessionDoc] = useState<DocMeta | null>(null)
  const [docs, setDocs] = useState<DocMeta[] | null>(null)
  const [docsError, setDocsError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('docs')
  const [target, setTarget] = useState<ViewerTarget | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [docsKey, setDocsKey] = useState(0)
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const { messages, busy, ask, retry, stop, reset } = useChat(collection)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('sanad-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    setDocs(null)
    setDocsError(null)
    fetchDocuments(collection)
      .then(setDocs)
      .catch((e: Error) => {
        setDocsError(e.message)
        if (collection === 'session') {
          setCollection('demo')
          setSessionDoc(null)
        }
      })
  }, [collection, docsKey])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Follow the streaming answer if the reader is near the bottom; always jump down when a new question is sent.
  const asked = messages.filter((m) => m.role === 'user').length
  const lastAsked = useRef(asked)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const newQuestion = asked !== lastAsked.current
    lastAsked.current = asked
    if (newQuestion || el.scrollHeight - el.scrollTop - el.clientHeight < 240) el.scrollTo({ top: el.scrollHeight })
  }, [messages, asked])

  const open = useCallback(
    (docId: string, title: string, page: number, bboxes: Source['bboxes']) => {
      setTarget({ docId, title, url: documentUrl(docId, collection), page, bboxes, nonce: Date.now() })
      setTab('viewer')
      if (!desktop) setDrawer(true)
    },
    [collection, desktop],
  )

  const switchCollection = (c: Collection) => {
    reset()
    setTarget(null)
    setTab('docs')
    setCollection(c)
  }

  const panel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-1 border-b border-slate-200 px-3 pt-2 dark:border-slate-800" role="tablist">
        {(['docs', 'viewer'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            disabled={t === 'viewer' && !target}
            onClick={() => setTab(t)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition disabled:opacity-40 ${tab === t ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
          >
            {t === 'docs' ? <FolderOpen className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
            {t === 'docs' ? 'Documents' : 'Viewer'}
          </button>
        ))}
        <button type="button" onClick={() => setDrawer(false)} className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800" aria-label="Close panel">
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'viewer' && target ? (
          <ViewerBoundary url={target.url}>
            <Suspense fallback={<div className="m-4 h-2/3 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />}>
              {/* key: a new document gets a fresh viewer (page count, page size) */}
              <PdfViewer key={target.url} target={target} />
            </Suspense>
          </ViewerBoundary>
        ) : (
          <DocumentsList docs={docs} error={docsError} isSession={collection === 'session'} onOpen={(d) => open(d.doc_id, d.title, 1, [])} onUpload={() => setUploading(true)} />
        )}
      </div>
    </div>
  )

  return (
    <div className="flex h-dvh flex-col">
      <Header dark={dark} onToggleTheme={() => setDark((d) => !d)} onNewChat={reset} onUpload={() => setUploading(true)} onDocuments={() => setDrawer(true)} />
      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          {collection === 'session' && sessionDoc && (
            <div className="flex items-center gap-2 border-b border-indigo-100 bg-indigo-50 px-4 py-2 text-sm text-indigo-900 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-100">
              <FileText className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">
                Answering from <strong>{sessionDoc.title}</strong> · temporary, deleted after 1 hour
              </span>
              <button type="button" onClick={() => switchCollection('demo')} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-500/20">
                <ArrowLeft className="size-3.5" aria-hidden /> Demo docs
              </button>
            </div>
          )}
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
              {messages.length === 0 ? (
                <EmptyState onAsk={(q) => void ask(q)} isSession={collection === 'session'} docTitle={sessionDoc?.title} />
              ) : (
                messages.map((m) => <Message key={m.id} msg={m} onCite={(s) => open(s.doc_id, s.doc_title, s.page, s.bboxes)} onRetry={retry} />)
              )}
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl px-4 pb-3">
            <Composer busy={busy} onSend={(q) => void ask(q)} onStop={stop} />
            <footer className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] text-slate-500 dark:text-slate-400">
              <span>Answers come only from the documents — check the cited sources.</span>
              <span aria-hidden className="hidden sm:inline">·</span>
              <span>
                Built by <a href={PORTFOLIO_URL} className="font-medium text-slate-700 hover:text-indigo-600 dark:text-slate-200">Aziz Rajhi</a> ·{' '}
                <a href={PORTFOLIO_URL} className="hover:text-indigo-600">Portfolio</a> · <a href={UPWORK_URL} className="hover:text-indigo-600">Upwork</a>
              </span>
            </footer>
          </div>
        </main>
        {desktop && (
          <aside className="w-[44%] max-w-[760px] min-w-[380px] border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" aria-label="Documents and viewer">
            {panel}
          </aside>
        )}
      </div>

      {drawer && !desktop && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Documents and viewer">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 top-10 overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-slate-950">{panel}</div>
        </div>
      )}

      {uploading && (
        <UploadDialog
          onClose={() => setUploading(false)}
          onDone={(doc) => {
            setUploading(false)
            setSessionDoc(doc)
            setDocsKey((k) => k + 1)
            setDrawer(false)
            switchCollection('session')
          }}
        />
      )}
    </div>
  )
}
