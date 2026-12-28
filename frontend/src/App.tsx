import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowUpRight, FileText, X } from 'lucide-react'
import { documentUrl, fetchDocuments, type ApiError, type Collection, type DocMeta, type Source } from './api'
import { useChat } from './useChat'
import type { ReviewState } from './review/states'
import { Header } from './components/Header'
import { EmptyState } from './components/EmptyState'
import { Turn } from './components/Message'
import { Composer } from './components/Composer'
import { DocumentsList } from './components/DocumentsList'
import { Footer } from './components/Footer'
import { Panel, type Tab } from './components/Panel'
import { Sheet } from './components/Sheet'
import { UploadDialog } from './components/UploadDialog'
import type { ViewerTarget } from './components/PdfViewer'

// A reload while the sheet was open leaves its history entry behind.
if (history.state?.sheet) history.replaceState(null, '')

export default function App({ review }: { review?: ReviewState }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [collection, setCollection] = useState<Collection>(review?.sessionDoc ? 'session' : 'demo')
  const [sessionDoc, setSessionDoc] = useState<DocMeta | null>(review?.sessionDoc ?? null)
  const [expired, setExpired] = useState(false)
  const [docs, setDocs] = useState<DocMeta[] | null>(null)
  const [docsFailed, setDocsFailed] = useState(false)
  const [docsKey, setDocsKey] = useState(0)
  const [tab, setTab] = useState<Tab>(review?.target ? 'viewer' : 'docs')
  const [target, setTarget] = useState<ViewerTarget | null>(review?.target ?? null)
  const [drawer, setDrawer] = useState(!!review?.target || !!review?.sheet)
  const [uploading, setUploading] = useState(!!review?.upload)
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [status, setStatus] = useState({ text: '', n: 0 })
  const { messages, busy, ask, retry, stop, reset } = useChat(collection, review?.messages)
  const scroller = useRef<HTMLDivElement>(null)
  const sheetOpener = useRef<HTMLElement>(null)
  const uploadOpener = useRef<HTMLElement>(null)

  /** Polite announcement. Never use a text that e2e or the screenshot scripts look up on the page. */
  const announce = useCallback((text: string) => setStatus((s) => ({ text, n: s.n + 1 })), [])
  /** For buttons that disappear when used: keeps keyboard focus in the conversation. */
  const focusThread = () => scroller.current?.focus({ preventScroll: true })

  function toggleTheme() {
    const next = !dark
    window.Motion.setTheme(() => {
      flushSync(() => setDark(next))
      document.documentElement.classList.toggle('dark', next)
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim()
    })
    localStorage.setItem('sanad-theme', next ? 'dark' : 'light')
    announce(next ? 'Dark mode on' : 'Light mode on')
  }

  const switchCollection = (c: Collection) => {
    reset()
    setTarget(null)
    setTab('docs')
    setCollection(c)
    announce(c === 'session' ? 'Using your uploaded PDF' : 'Back on the demo documents')
    focusThread()
  }

  useEffect(() => {
    let stale = false
    setDocs(null)
    setDocsFailed(false)
    const load = review?.docs ? review.docs() : fetchDocuments(collection)
    load
      .then((d) => !stale && setDocs(d))
      .catch((e: ApiError) => {
        if (stale) return
        if (collection === 'session' && e.code === 'expired') {
          setExpired(true)
          switchCollection('demo')
        } else setDocsFailed(true)
      })
    return () => {
      stale = true
    }
  }, [collection, docsKey])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Widening to desktop removes an open sheet without its own close: drop its history entry, or the next Back does nothing.
  useEffect(() => {
    if (desktop && history.state?.sheet) history.back()
  }, [desktop])

  // A new question brings its turn into view. Its answer is then followed while the reader is near the bottom,
  // but never past the start of the question and never backwards.
  const answers = messages.filter((m) => m.role === 'assistant')
  const asked = answers.length
  const last = answers.at(-1)
  const lastId = useRef(last?.id)
  useEffect(() => {
    const el = scroller.current
    const newQuestion = last?.id !== lastId.current // a retry too: it replaces the last turn
    lastId.current = last?.id
    if (!el || !last) return // the empty state is read from its top
    if (!newQuestion && el.scrollHeight - el.scrollTop - el.clientHeight >= 240) return
    const start = [...el.querySelectorAll<HTMLElement>('.turn-ask')].at(-1)!.offsetTop - 24 // the space above the first question
    el.scrollTo({ top: newQuestion ? start : Math.max(el.scrollTop, start) }) // the browser stops at the end of the content
  }, [messages])

  useEffect(() => {
    if (!last) return
    if (last.status === 'pending') announce('Searching the documents')
    else if (last.error?.code === 'stopped') announce('Answer stopped')
    else if (last.status === 'error') announce('The answer failed')
    else if (last.status === 'done') {
      const n = last.sources?.length ?? 0
      announce(last.notFound ? 'Answer ready: not found in the documents' : n ? `Answer ready, ${n} source${n === 1 ? '' : 's'} cited` : 'Answer ready')
    }
  }, [last?.id, last?.status])

  const askNow = (q: string) => {
    setExpired(false)
    void ask(q)
    focusThread()
  }
  const newChat = () => {
    reset()
    announce('New conversation started')
  }
  const openUpload = (opener: HTMLElement) => {
    uploadOpener.current = opener
    setUploading(true)
  }

  const open = (t: Omit<ViewerTarget, 'url' | 'nonce'>) => {
    setTarget({ ...t, url: documentUrl(t.docId, collection), nonce: Date.now() })
    setTab('viewer')
    if (!desktop) setDrawer(true)
    announce(`Opened ${t.title} at page ${t.page}`)
  }
  const cite = (messageId: string, s: Source, opener: HTMLElement) => {
    sheetOpener.current = opener
    open({ docId: s.doc_id, title: s.doc_title, page: s.page, bboxes: s.bboxes, cite: s, citeKey: `${messageId}:${s.id}` })
  }

  const viewerShown = tab === 'viewer' && (desktop || drawer)
  const openId = (messageId: string) => (viewerShown && target?.citeKey?.startsWith(`${messageId}:`) ? Number(target.citeKey.slice(messageId.length + 1)) : undefined)

  const panel = (close?: () => void) => (
    <Panel tab={tab} onTab={setTab} target={target} count={docs?.length} onClose={close}>
      <DocumentsList
        docs={docs}
        failed={docsFailed}
        isSession={collection === 'session'}
        openDocId={target?.docId}
        onOpen={(d) => {
          flushSync(() => open({ docId: d.doc_id, title: d.title, page: 1, bboxes: [] }))
          document.getElementById('tab-viewer')?.focus() // the row that was clicked is gone
        }}
        onUpload={openUpload}
        onRetry={() => setDocsKey((k) => k + 1)}
      />
    </Panel>
  )

  return (
    <div className="app relative flex h-dvh flex-col overflow-clip">
      <a href="#question" className="sr-only z-50 focus:not-sr-only focus:absolute focus:m-2 focus:rounded-md focus:bg-(--accent-fill) focus:px-4 focus:py-3 focus:text-sm focus:text-(--on-accent)">Skip to the question field</a>
      <Header
        dark={dark}
        onToggleTheme={toggleTheme}
        onNewChat={newChat}
        onUpload={openUpload}
        onDocuments={(opener) => {
          sheetOpener.current = opener
          setTab('docs')
          setDrawer(true)
        }}
      />
      {collection === 'session' && sessionDoc && (
        <div className="banner">
          <p className="flex min-w-0 max-w-full items-center gap-2 max-sm:pt-2">
            <FileText className="size-4 flex-none" aria-hidden />
            <span className="flex-none">You’re asking your own document</span>
            <strong className="truncate font-semibold max-sm:hidden" title={sessionDoc.title}>{sessionDoc.title}</strong>
          </p>
          <p className="max-lg:hidden">Deleted after 1 hour</p>
          <button type="button" onClick={() => switchCollection('demo')}>Back to the demo <ArrowUpRight className="size-3.5" aria-hidden /></button>
        </div>
      )}
      {expired && collection === 'demo' && (
        <div className="banner !flex-nowrap">
          <p className="py-2">Your PDF has expired. Uploaded files are kept for 1 hour, so you are back on the demo documents.</p>
          <button
            type="button"
            onClick={() => {
              setExpired(false)
              focusThread()
            }}
            className="min-w-(--touch) justify-center"
            aria-label="Dismiss this notice"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div ref={scroller} tabIndex={-1} className="relative min-h-0 flex-1 overflow-y-auto outline-offset-[-2px]">
            <div className="mx-auto flex min-h-full max-w-[calc(var(--chat-max)+2*var(--pad-x))] flex-col px-(--pad-x) pt-4 lg:pt-6">
              {asked === 0 ? (
                <EmptyState onAsk={askNow} isSession={collection === 'session'} docTitle={sessionDoc?.title} />
              ) : (
                <div className="thread" role="log" aria-live="off" aria-label="Conversation">
                  {answers.map((m) => (
                    <Turn
                      key={m.id}
                      msg={m}
                      asked={answers.map((a) => a.question ?? '')}
                      isLast={m === last}
                      isSession={collection === 'session'}
                      openId={openId(m.id)}
                      onCite={(s, opener) => cite(m.id, s, opener)}
                      onAsk={askNow}
                      onRetry={(q) => {
                        retry(q)
                        focusThread()
                      }}
                      onUpload={openUpload}
                      onDemo={() => switchCollection('demo')}
                      announce={announce}
                    />
                  ))}
                </div>
              )}
              {!desktop && <div className="mt-auto pt-5"><Footer /></div>}
            </div>
          </div>
          <div className="mx-auto w-full max-w-[calc(var(--chat-max)+2*var(--pad-x))] flex-none px-(--pad-x) pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {desktop && asked > 0 && (
              <p className="label mb-2 flex items-center gap-2">
                <span className="dot" aria-hidden />Asking about <span className="text-(--text)">{collection === 'session' ? 'your PDF' : 'Nova Systems docs'}</span>
              </p>
            )}
            <Composer busy={busy} isSession={collection === 'session'} onSend={(q) => void (setExpired(false), ask(q))} onStop={stop} />
            {desktop && <div className="pt-2"><Footer /></div>}
          </div>
        </main>
        {desktop && <aside className="panel flex-none" aria-label="Documents and viewer">{panel()}</aside>}
      </div>

      <div className="sr-status sr-only" role="status" aria-live="polite"><span key={status.n}>{status.text}</span></div>

      {drawer && !desktop && (
        <Sheet
          onClose={() => {
            setDrawer(false)
            announce('Panel closed')
            sheetOpener.current?.focus()
          }}
        >
          {panel}
        </Sheet>
      )}

      {uploading && (
        <UploadDialog
          review={review?.upload}
          onClose={() => {
            setUploading(false)
            uploadOpener.current?.focus()
          }}
          onDone={(doc) => {
            flushSync(() => {
              setUploading(false)
              setDrawer(false)
            }) // both modals must be gone before focus can move into the conversation
            if (history.state?.sheet) history.back() // the sheet was removed without its own close: drop its history entry
            setSessionDoc(doc)
            setDocsKey((k) => k + 1)
            switchCollection('session')
          }}
        />
      )}
    </div>
  )
}
