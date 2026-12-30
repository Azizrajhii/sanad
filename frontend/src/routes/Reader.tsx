import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router'
import { ArrowLeft, ChevronDown, ChevronUp, ExternalLink, LayoutGrid, Search, X } from 'lucide-react'
import type { Source } from '../api'
import { askLink, docById, pageThumb, type LibraryDoc } from '../data/documents'
import { findHits, type Hit, type Word } from '../search'
import { announce } from '../ui'
import { cleanPath } from '../routes'
import { DemoLabel } from '../components/Brand'
import { PdfPane, type PaneTarget } from '../components/PdfPane'

const wordFiles = import.meta.glob<Word[][]>('../data/words/*.json', { import: 'default' })

export default function Reader() {
  const { pathname } = useLocation()
  const doc = docById(cleanPath(pathname).split('/').pop())! // the router sends only known documents here
  return <DocumentReader key={doc.id} doc={doc} />
}

function PageButtons({ doc, page, onPick }: { doc: LibraryDoc; page: number; onPick: (n: number) => void }) {
  return (
    <ol>
      {Array.from({ length: doc.pages }, (_, i) => i + 1).map((n) => (
        <li key={n}>
          <button type="button" className="page-thumb" aria-label={`Page ${n}`} aria-current={n === page || undefined} data-current={n === page || undefined} onClick={() => onPick(n)}>
            <img src={pageThumb(doc.id, n)} alt="" width="160" height="226" loading="lazy" />
            <span>{n}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function PagesDialog({ doc, page, onPick, onClose }: { doc: LibraryDoc; page: number; onPick: (n: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = () => window.Motion.closeDialog(ref.current)
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="pages-dialog"
      aria-labelledby="pages-title"
      onClick={(e) => e.target === e.currentTarget && close()}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClose={onClose}
    >
      <div className="dialog-head">
        <h2 id="pages-title" className="dialog-title">Pages</h2>
        <button type="button" className="btn btn-icon btn-quiet" aria-label="Close" onClick={close}><X aria-hidden /></button>
      </div>
      <PageButtons
        doc={doc}
        page={page}
        onPick={(n) => {
          onPick(n)
          close()
        }}
      />
    </dialog>
  )
}

function DocumentReader({ doc }: { doc: LibraryDoc }) {
  const location = useLocation()
  const first: PaneTarget = { docId: doc.id, title: doc.title, page: 1, bboxes: [], nonce: 0 }
  const [target, setTarget] = useState(first)
  const [ready, setReady] = useState(false) // the page and the passage in the link are applied after the first render
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(false)
  const [pagesOpen, setPagesOpen] = useState(false)
  const [finding, setFinding] = useState(false) // phones: the search row is open
  const [query, setQuery] = useState('')
  const [words, setWords] = useState<Word[][] | 'loading' | 'failed'>()
  const [hits, setHits] = useState<{ q: string; list: Hit[]; at: number }>()
  const field = useRef<HTMLInputElement>(null)
  const findButton = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLElement>(null)
  const q = query.trim()

  const go = (t: Partial<PaneTarget> & { page: number }) => {
    setTarget({ ...first, ...t, nonce: Date.now() })
    setPage(t.page)
  }

  useEffect(() => {
    const source = (location.state as { source?: Source } | null)?.source
    const wanted = Number(new URLSearchParams(location.search).get('page')) || 1
    if (source?.doc_id === doc.id) go({ page: source.page, bboxes: source.bboxes, cite: source })
    else go({ page: Math.min(Math.max(Math.trunc(wanted), 1), doc.pages) })
    // In development ?state=viewer-error shows the failure of a document.
    if (import.meta.env.DEV && location.search.includes('state=viewer-error')) go({ docId: 'missing', page: 1 })
    setReady(true)
  }, [])

  // The rail follows the page, without moving anything else.
  useEffect(() => {
    const el = rail.current
    const thumb = el?.querySelector<HTMLElement>('[data-current]')
    if (el && thumb) el.scrollTo({ top: thumb.offsetTop - (el.clientHeight - thumb.offsetHeight) / 2 })
  }, [page])

  const loadWords = () => {
    if (words && words !== 'failed') return
    setWords('loading')
    wordFiles[`../data/words/${doc.id}.json`]().then(setWords, () => setWords('failed'))
  }

  const showHit = (list: Hit[], at: number) => go({ page: list[at].page, focusBox: list[at].rects[0] })

  useEffect(() => {
    if (!Array.isArray(words)) return
    if (q.length < 2) return setHits(undefined)
    const t = setTimeout(() => {
      const list = findHits(words, q)
      const at = Math.max(list.findIndex((h) => h.page >= page), 0)
      setHits({ q, list, at })
      if (!list.length) return announce('Nothing found')
      announce(list.length === 1 ? `1 match, page ${list[0].page}` : `${list.length} matches, the first on page ${list[at].page}`)
      showHit(list, at)
    }, 150)
    return () => clearTimeout(t)
  }, [q, words])

  const move = (by: number) => {
    if (!hits?.list.length || hits.q !== q) return
    const at = (hits.at + by + hits.list.length) % hits.list.length
    setHits({ ...hits, at })
    showHit(hits.list, at)
    announce(`Match ${at + 1}, page ${hits.list[at].page}`)
  }
  const closeSearch = () => {
    flushSync(() => {
      setQuery('')
      setHits(undefined)
      setFinding(false)
    })
    findButton.current?.focus() // on phones it is back; from 768 up it is hidden and the field keeps the focus
  }

  const status =
    words === 'failed' ? 'failed'
    : !q ? ''
    : q.length < 2 ? 'Type at least 2 characters.'
    : !hits || hits.q !== q ? 'Searching…'
    : hits.list.length ? 'found' : `No match for “${q}”`

  return (
    <div className="reader">
      <div className="reader-bar" data-finding={finding || undefined}>
        <Link to="/documents" className="btn btn-quiet reader-back" aria-label="Back to documents"><ArrowLeft aria-hidden /><span>Documents</span></Link>
        <h1 title={doc.title}>{doc.title}</h1>
        <p className="meta reader-page"><span className="wide-status">Page {page} of {doc.pages}</span><span className="narrow-status" aria-hidden>{page}/{doc.pages}</span></p>
        <button type="button" className="btn reader-pages" onClick={() => setPagesOpen(true)}><LayoutGrid aria-hidden />Pages</button>
        <button
          ref={findButton}
          type="button"
          className="btn reader-find"
          onClick={() => {
            flushSync(() => setFinding(true))
            field.current?.focus()
          }}
        >
          <Search aria-hidden />Find
        </button>
        <div className="find" role="search">
          <div className="find-field">
            <Search aria-hidden />
            <input
              ref={field}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              placeholder="Find in document"
              aria-label="Find in this document"
              onFocus={loadWords}
              onChange={(e) => {
                loadWords()
                setQuery(e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') move(e.shiftKey ? -1 : 1)
                if (e.key === 'Escape') closeSearch()
              }}
            />
          </div>
          <p className="meta find-count">
            {status === 'found' ? <><span className="wide-status">{hits!.at + 1} of {hits!.list.length}</span><span className="narrow-status">{hits!.at + 1}/{hits!.list.length}</span></>
            : status === 'failed' ? <>Search isn’t available. Check your connection. <button type="button" className="link" onClick={loadWords}>Retry</button></>
            : status}
          </p>
          <button type="button" className="btn btn-icon btn-quiet" aria-label="Previous match" aria-disabled={status !== 'found'} onClick={() => move(-1)}><ChevronUp aria-hidden /></button>
          <button type="button" className="btn btn-icon btn-quiet" aria-label="Next match" aria-disabled={status !== 'found'} onClick={() => move(1)}><ChevronDown aria-hidden /></button>
          <button type="button" className="btn btn-icon btn-quiet find-close" aria-label="Close search" onClick={closeSearch}><X aria-hidden /></button>
        </div>
        <Link to={askLink(doc.id, doc.questions[0].q)} className="btn reader-ask-bar">Ask about this document</Link>
        <a href={`/api/documents/${doc.id}/file`} target="_blank" rel="noopener" className="btn btn-icon btn-quiet reader-open" aria-label="Open PDF in a new tab" title="Open PDF in a new tab"><ExternalLink aria-hidden /></a>
      </div>
      <nav ref={rail} className="page-rail" aria-label="Pages"><PageButtons doc={doc} page={page} onPick={(n) => go({ page: n })} /></nav>
      <div ref={body} className="reader-body">
        <PdfPane
          target={target}
          live={ready}
          textLayer
          zoom={zoom ? 1.6 : 1}
          marks={hits?.list.map((h, i) => ({ ...h, current: i === hits.at }))}
          onStatus={setPage}
        />
      </div>
      <aside className="reader-aside" aria-label="About this document">
        <p className="meta">{doc.langLabel}, {doc.pages} pages</p>
        <p>{doc.description}</p>
        <Link to={askLink(doc.id, doc.questions[0].q)} className="btn btn-primary">Ask about this document</Link>
        <p className="meta">Opens the demo with a question ready. Sanad searches all 4 documents.</p>
        <h2>You can ask</h2>
        <ul>{doc.questions.map(({ q, lang }) => <li key={q}><Link to={askLink(doc.id, q)} className="link" lang={lang}>{q}</Link></li>)}</ul>
        <DemoLabel />
      </aside>
      <div className="reader-ask">
        <DemoLabel />
        <Link to={askLink(doc.id, doc.questions[0].q)} className="btn btn-primary">Ask about this document</Link>
        <button type="button" className="btn" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? 'Fit width' : '160 %'}</button>
        <p className="meta">Opens the demo with a question ready. Sanad searches all 4 documents.</p>
      </div>
      {pagesOpen && (
        <PagesDialog
          doc={doc}
          page={page}
          onPick={(n) => go({ page: n })}
          onClose={() => {
            setPagesOpen(false)
            body.current?.querySelector<HTMLElement>('.pdf-scroller')?.focus({ preventScroll: true })
          }}
        />
      )}
    </div>
  )
}
