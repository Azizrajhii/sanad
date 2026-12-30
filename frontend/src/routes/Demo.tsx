import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router'
import { BookOpen, ChevronDown, ChevronUp, FileText, X } from 'lucide-react'
import { documentUrl, fetchDocuments, type ApiError, type Collection, type DocMeta, type Source } from '../api'
import { useChat } from '../useChat'
import { announce, useDesktop } from '../ui'
import { docById, DOCS, pageThumb } from '../data/documents'
import type { ReviewState } from '../review/states'
import { DemoLabel } from '../components/Brand'
import { Composer } from '../components/Composer'
import { EmptyState } from '../components/EmptyState'
import { DemoFooter, External } from '../components/Footer'
import { NEW_CHAT } from '../components/Header'
import { Turn, type ChatMessage } from '../components/Message'
import { PdfPane, type PaneTarget } from '../components/PdfPane'
import { Sheet } from '../components/Sheet'
import { UploadDialog } from '../components/UploadDialog'

// ?state=… review switches: recorded answers and staged errors, on the dev server only; the production build leaves them out.
const params = import.meta.env.SSR ? undefined : new URLSearchParams(location.search)
const review: ReviewState | undefined = import.meta.env.DEV && params?.has('state') ? (await import('../review/states')).reviewState(params) : undefined

const firstPage = (d: { doc_id: string; title: string }): PaneTarget => ({ docId: d.doc_id, title: d.title, page: 1, bboxes: [], nonce: 0 })
const demoDoc = (id = DOCS[0].id): PaneTarget => ({ ...firstPage({ doc_id: id, title: docById(id)!.title }) })
const passage = (messageId: string, s: Source): PaneTarget => ({ docId: s.doc_id, title: s.doc_title, page: s.page, bboxes: s.bboxes, cite: s, citeKey: `${messageId}:${s.id}`, nonce: Date.now() })

/** The source of the first number in the answer. */
const firstCited = (m: ChatMessage) => m.sources?.find((s) => s.id === Number(/\[(\d+)/.exec(m.content)?.[1])) ?? m.sources?.[0]

// The conversation survives a visit to another page of the site, not a reload.
let saved: { messages: ChatMessage[]; collection: Collection; sessionDoc: DocMeta | null; target: PaneTarget } | undefined

/** A running answer is stopped when the page is left. */
const settle = (m: ChatMessage): ChatMessage =>
  m.status === 'pending' || m.status === 'streaming' ? { ...m, status: m.content ? 'done' : 'error', error: { code: 'stopped', message: 'Stopped.' } } : m

export default function Demo() {
  const [restored] = useState(() => saved)
  const [collection, setCollection] = useState<Collection>(review?.sessionDoc ? 'session' : (restored?.collection ?? 'demo'))
  const [sessionDoc, setSessionDoc] = useState<DocMeta | null>(review?.sessionDoc ?? restored?.sessionDoc ?? null)
  const [expired, setExpired] = useState(false)
  const [target, setTarget] = useState<PaneTarget>(review?.target ?? (review?.sessionDoc ? firstPage(review.sessionDoc) : (restored?.target ?? demoDoc())))
  const [live, setLive] = useState(!!review?.target || collection === 'session' || !!restored?.target.cite) // pdf.js is wanted
  const [drawer, setDrawer] = useState(!!review?.target || !!review?.sheet)
  const [uploading, setUploading] = useState(!!review?.upload)
  const [prefill, setPrefill] = useState<string>()
  const [fromDocument, setFromDocument] = useState(false)
  const [at, setAt] = useState({ page: 1, pages: 0 })
  const [search] = useSearchParams()
  const desktop = useDesktop()
  const { messages, busy, ask, retry, stop, reset } = useChat(collection, review?.messages ?? restored?.messages)
  const scroller = useRef<HTMLDivElement>(null)
  const sheetOpener = useRef<HTMLElement>(null)
  const uploadOpener = useRef<HTMLElement>(null)
  const isSession = collection === 'session'

  /** For buttons that disappear when used: keeps keyboard focus in the conversation. */
  const focusThread = () => scroller.current?.focus({ preventScroll: true })

  const show = (t: PaneTarget) => {
    setTarget(t)
    setAt({ page: t.page, pages: 0 })
  }

  const switchCollection = (c: Collection, doc: DocMeta | null = sessionDoc) => {
    reset()
    show(c === 'session' && doc ? firstPage(doc) : demoDoc())
    setLive(c === 'session')
    setCollection(c)
    announce(c === 'session' ? 'Using your uploaded PDF' : 'Back on the demo documents')
    focusThread()
  }

  // What the link asked for, read once on entry.
  useEffect(() => {
    const doc = docById(search.get('doc'))
    const q = search.get('q')
    if (doc) {
      if (collection === 'session') switchCollection('demo')
      show(demoDoc(doc.id))
      setFromDocument(true)
    }
    if (q && !restored?.messages.some((m) => m.content === q)) {
      setPrefill(q)
      announce('A question is in the field. It has not been sent.')
    }
    if (search.get('upload') === '1') setUploading(true)
    // A reload while the sheet was open leaves its history entry behind.
    if (history.state?.sheet) history.replaceState({ ...history.state, sheet: undefined }, '')
  }, [])

  // The uploaded PDF may have been deleted while the visitor was on another page.
  useEffect(() => {
    if (review || restored?.collection !== 'session') return
    let stale = false
    fetchDocuments('session').catch((e: ApiError) => {
      if (stale || e.code !== 'expired') return
      setExpired(true)
      switchCollection('demo')
    })
    return () => {
      stale = true
    }
  }, [])

  const latest = useRef({ messages, collection, sessionDoc, target, stop })
  latest.current = { messages, collection, sessionDoc, target, stop }
  useEffect(
    () => () => {
      const { stop, messages, ...rest } = latest.current
      stop()
      if (!review) saved = { ...rest, messages: messages.map(settle) }
    },
    [],
  )

  // Widening to desktop removes an open sheet without its own close: drop its history entry, or the next Back does nothing.
  useEffect(() => {
    if (!desktop || !drawer) return
    setDrawer(false)
    if (history.state?.sheet) history.back()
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

  const paneTouched = useRef(false) // since the last question
  const running = useRef<string>(undefined) // an answer that this visit has seen running
  const touch = () => {
    paneTouched.current = true
  }
  useEffect(() => {
    if (!last) return
    if (last.status === 'pending') {
      if (!review) running.current = last.id
      announce('Looking for an answer')
      const slow = setTimeout(() => announce('This is taking longer than usual'), 6000)
      return () => clearTimeout(slow)
    }
    if (last.error?.code === 'stopped') announce('Answer stopped')
    else if (last.status === 'error') announce('The answer failed')
    else if (last.status === 'done') {
      const n = last.sources?.length ?? 0
      announce(last.notFound ? 'Answer ready: nothing found in the documents' : n ? `Answer ready, ${n} source${n === 1 ? '' : 's'} cited` : 'Answer ready')
      // On desktop a new answer opens its first source by itself, unless the visitor is using the PDF.
      const source = firstCited(last)
      if (running.current === last.id && source && desktop && !paneTouched.current) show(passage(last.id, source))
    }
  }, [last?.id, last?.status])

  const prepareAsk = () => {
    setExpired(false)
    setFromDocument(false)
    paneTouched.current = false
    if (desktop) setLive(true) // pdf.js loads while the answer is written
  }
  const askNow = (q: string) => {
    prepareAsk()
    void ask(q)
    focusThread()
  }
  const newChat = () => {
    reset()
    announce('New conversation started')
    focusThread()
  }
  useEffect(() => {
    window.addEventListener(NEW_CHAT, newChat)
    return () => window.removeEventListener(NEW_CHAT, newChat)
  })
  const openUpload = (opener: HTMLElement) => {
    uploadOpener.current = opener
    setUploading(true)
  }

  const cite = (messageId: string, s: Source, opener: HTMLElement) => {
    touch()
    sheetOpener.current = opener
    show(passage(messageId, s))
    setLive(true)
    if (!desktop) setDrawer(true)
    announce(`Source ${s.id} is open in the viewer`)
  }

  const viewerShown = desktop || drawer
  const openId = (messageId: string) => (viewerShown && live && target.citeKey?.startsWith(`${messageId}:`) ? Number(target.citeKey.slice(messageId.length + 1)) : undefined)
  const peekSource = last?.status === 'done' ? firstCited(last) : undefined
  const pages = at.pages || (isSession ? sessionDoc?.pages : docById(target.docId)?.pages)

  const pane = (close?: () => void) => (
    <>
      <div className="pdf-bar">
        {isSession ? (
          <p className="pdf-title" title={target.title}>{target.title}</p>
        ) : (
          <div className="pick">
            <select
              aria-label="Document shown"
              value={target.docId}
              onChange={(e) => {
                touch()
                const t = demoDoc(e.target.value)
                show({ ...t, nonce: Date.now() })
                setLive(true)
                announce(`Now showing ${t.title}`)
              }}
            >
              {!docById(target.docId) && <option value={target.docId}>{target.title}</option>}
              {DOCS.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </div>
        )}
        <p className="meta pdf-page-status">{pages ? `Page ${at.page} of ${pages}` : `Page ${at.page}`}</p>
        {isSession ? (
          // documentUrl reads browser storage; a session exists only in the browser
          <External href={documentUrl(target.docId, 'session')} className="link pdf-link">Open PDF in a new tab</External>
        ) : (
          <Link to={`/documents/${target.docId}?page=${at.page}`} replace={!!close} className="link pdf-link reader-link" title="Open in the reader">
            <BookOpen aria-hidden /><span>Open in the reader</span>
          </Link>
        )}
        {close && <button type="button" onClick={close} className="btn btn-icon btn-quiet" aria-label="Close viewer"><X aria-hidden /></button>}
      </div>
      <PdfPane target={target} collection={collection} live={close ? true : live && desktop} onWake={() => (touch(), setLive(true))} onStatus={(page, pages) => setAt({ page, pages })} />
    </>
  )

  return (
    <div className="demo-grid">
      <h1 className="sr-only">Sanad live demo</h1>
      <section className="pdf-pane" aria-label="Document" onPointerDown={touch} onWheel={touch} onKeyDown={touch}>
        {!(drawer && !desktop) && pane()}
      </section>
      <section className="chat-pane" aria-label="Chat">
        <div className="chat-bar">
          <DemoLabel />
          <button type="button" onClick={(e) => openUpload(e.currentTarget)} className="btn" aria-label="Try your own PDF"><span className="wide-chat">Try your own PDF</span><span className="narrow-chat">Your own PDF</span></button>
          <button type="button" onClick={newChat} className="btn chat-new">New chat</button>
        </div>
        {isSession && sessionDoc && (
          <div className="banner">
            <FileText aria-hidden />
            <p><b>You’re asking your own document</b> <span className="banner-title" title={sessionDoc.title}>{sessionDoc.title}</span> <span className="meta">Deleted within about an hour</span></p>
            <button type="button" className="link" onClick={() => switchCollection('demo')}>Back to the demo</button>
          </div>
        )}
        {expired && !isSession && (
          <div className="banner">
            <p>Your PDF has expired. Uploaded files are deleted after about an hour, so you are back on the demo documents.</p>
            <button
              type="button"
              onClick={() => {
                setExpired(false)
                focusThread()
              }}
              className="btn btn-icon btn-quiet"
              aria-label="Dismiss this notice"
            >
              <X aria-hidden />
            </button>
          </div>
        )}
        <div ref={scroller} tabIndex={-1} className="chat-scroller overflow-y-auto">
          <div className="chat-col">
            {asked === 0 ? (
              <EmptyState onAsk={askNow} isSession={isSession} docTitle={sessionDoc?.title} />
            ) : (
              <div className="thread" role="log" aria-live="off" aria-label="Conversation">
                {answers.map((m) => (
                  <Turn
                    key={m.id}
                    msg={m}
                    asked={answers.map((a) => a.question ?? '')}
                    isLast={m === last}
                    isSession={isSession}
                    openId={openId(m.id)}
                    onCite={(s, opener) => cite(m.id, s, opener)}
                    onAsk={askNow}
                    onRetry={(q) => {
                      prepareAsk()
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
            <DemoFooter className="lg:hidden" />
          </div>
        </div>
        <div className="chat-foot">
          <div className="chat-col">
            {fromDocument && !isSession && <p className="meta prefill-note">Sanad searches all 4 documents, not only this one.</p>}
            <button
              type="button"
              className="pdf-peek lg:hidden"
              onClick={(e) => {
                if (peekSource) return cite(last!.id, peekSource, e.currentTarget)
                sheetOpener.current = e.currentTarget
                setLive(true)
                setDrawer(true)
              }}
            >
              {isSession ? <FileText aria-hidden /> : <img src={pageThumb(peekSource?.doc_id ?? target.docId, peekSource?.page ?? 1)} alt="" width="160" height="226" />}
              <span>{peekSource ? `See the source: page ${peekSource.page}` : <>Read the PDF <span className="meta">{target.title}</span></>}</span>
              <ChevronUp aria-hidden />
            </button>
            <Composer busy={busy} isSession={isSession} prefill={prefill} onSend={(q) => (prepareAsk(), void ask(q))} onStop={stop} />
            <DemoFooter className="max-lg:hidden" />
          </div>
        </div>
      </section>

      {drawer && !desktop && (
        <Sheet
          onClose={() => {
            setDrawer(false)
            announce('Viewer closed')
            sheetOpener.current?.focus()
          }}
        >
          {pane}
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
            flushSync(() => setUploading(false)) // the modal must be gone before focus can move into the conversation
            setSessionDoc(doc)
            setExpired(false)
            switchCollection('session', doc)
          }}
        />
      )}
    </div>
  )
}
