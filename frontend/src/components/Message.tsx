import { useEffect, useState } from 'react'
import { Check, CircleMinus, Copy, RotateCcw, TriangleAlert } from 'lucide-react'
import type { ApiError, Source } from '../api'
import { AnswerText } from './AnswerText'
import { SUGGESTIONS } from './EmptyState'
import { SourceContent } from './SourceCard'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  status: 'pending' | 'streaming' | 'done' | 'error'
  sources?: Source[]
  retrieved?: Source[]
  notFound?: boolean
  latencyMs?: number
  cached?: boolean
  error?: ApiError
  question?: string
  slow?: boolean // review switch: freezes the "still working" note on or off
}

interface Props {
  msg: ChatMessage // the assistant message; its question is msg.question
  asked: string[] // every question of the thread
  isLast: boolean
  isSession: boolean
  openId?: number
  onCite: (s: Source, opener: HTMLElement) => void
  onAsk: (question: string) => void
  onRetry: (question: string) => void
  onUpload: (opener: HTMLElement) => void
  onDemo: () => void
  announce: (text: string) => void
}

const ERRORS: Record<string, [title: string, body: string]> = {
  unavailable: ['The AI model is unavailable.', 'Wait a moment, then try again.'],
  rate_limit: ['Too many questions for now.', 'Wait a moment, then try again.'],
  network: ['The connection was cut.', 'Check your network, then try again.'],
  http: ['The question didn’t go through.', 'Try again.'],
  config: ['The demo can’t answer right now.', 'The answering service isn’t set up. Try again later, or read the documents.'],
  expired: ['Your PDF has expired.', 'Uploaded files are deleted after about an hour. Upload it again to continue.'],
}

function errorCopy({ code, message }: ApiError): [title: string, body: string] {
  const [title, body] = ERRORS[code] ?? ['Something went wrong.', 'Try again.']
  const wait = code === 'rate_limit' && /(\d+)\s*s\b/.exec(message)?.[1]
  return [title, wait ? `Try again in ${wait} s.` : (code === 'http' && message) || body]
}

function copyText(msg: ChatMessage): string {
  const refs = (msg.sources ?? []).map((s) => `[${s.id}] ${s.doc_title}, p. ${s.page}`).join('\n')
  return refs ? `${msg.content}\n\nSources:\n${refs}` : msg.content
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
const inDocs = (sources: Source[]) => count(new Set(sources.map((s) => s.doc_id)).size, 'document')

function Pending({ slow: frozen }: { slow?: boolean }) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 6000)
    return () => clearTimeout(t)
  }, [])
  const slow = frozen ?? late
  return (
    <div className="answer-pending">
      {/* keyed, so the change of text fades in */}
      <p className="answer-pending-status"><span key={String(slow)}>{slow ? 'Still working. A new question can take 10 seconds or more.' : 'Searching the documents…'}</span></p>
      <div className="answer-lines" aria-hidden><span /><span /><span /></div>
    </div>
  )
}

function ErrorBlock({ msg, isLast, onRetry, onUpload, onDemo }: Pick<Props, 'msg' | 'isLast' | 'onRetry' | 'onUpload' | 'onDemo'>) {
  const error = msg.error ?? { code: '', message: '' }
  const stopped = error.code === 'stopped'
  const [title, body] = errorCopy(error)
  return (
    <div className={stopped ? 'answer-stopped' : 'answer-error'} role={stopped ? undefined : 'alert'}>
      {!stopped && <h3 className="title"><TriangleAlert aria-hidden /> {title}</h3>}
      <p>{stopped ? 'Stopped.' : body}</p>
      {/* Retry replaces the last exchange, so only the last turn offers it. */}
      {isLast && (
        <div className="actions">
          {error.code === 'expired' ? (
            <>
              <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn">Upload it again</button>
              <button type="button" onClick={onDemo} className="btn">Back to the demo</button>
            </>
          ) : (
            <button type="button" onClick={() => onRetry(msg.question!)} className="btn" aria-label="Retry this question">
              <RotateCcw aria-hidden /> Retry
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Sources({ sources, openId, onCite }: { sources: Source[] } & Pick<Props, 'openId' | 'onCite'>) {
  return (
    <section className="sources">
      <h3>Sources <span className="meta">{count(sources.length, 'source')}</span></h3>
      <div className="source-list">
        {sources.map((s) => (
          <button key={s.id} type="button" className="source" data-open={openId === s.id || undefined} aria-current={openId === s.id || undefined} title="Open in document" onClick={(e) => onCite(s, e.currentTarget)}>
            <SourceContent source={s} open={openId === s.id} />
          </button>
        ))}
      </div>
      <p className="meta">Open a source to check the claim in the PDF.</p>
    </section>
  )
}

function Actions({ msg, announce }: Pick<Props, 'msg' | 'announce'>) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), state === 'copied' ? 1500 : 2000)
    return () => clearTimeout(t)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyText(msg))
      setState('copied')
      announce('Answer copied')
    } catch {
      setState('error')
      announce('Copying did not work')
    }
  }

  return (
    <div className="answer-actions">
      <button type="button" onClick={() => void copy()} className="copy-answer" data-state={state} title="Copy the answer with its sources">
        <span className="copy-icons" aria-hidden>
          <Copy className="copy-icon" />
          <Check className="copy-check" />
        </span>
        <span className="copy-labels">
          <span data-label="idle">Copy answer</span>
          <span data-label="copied" aria-hidden>Copied</span>
          <span data-label="error" aria-hidden>Copy failed</span>
        </span>
      </button>
      <p className="meta answer-facts">
        {msg.error?.code === 'stopped' && <span>Stopped before the end</span>}
        {msg.cached ? <span>Pre-computed answer</span> : msg.latencyMs !== undefined && <span>Answered in {(msg.latencyMs / 1000).toFixed(1)} s</span>}
      </p>
    </div>
  )
}

/** One exchange: the question as a heading, then its answer, refusal or error. */
export function Turn({ msg, asked, isLast, isSession, openId, onCite, onAsk, onRetry, onUpload, onDemo, announce }: Props) {
  const { status } = msg
  const sources = msg.sources ?? []
  const retrieved = msg.retrieved ?? []
  const refused = status === 'done' && !!msg.notFound
  const next = refused && isLast && !isSession ? SUGGESTIONS.slice(0, 5).filter((s) => !asked.includes(s.q)).slice(0, 2) : []
  const subtitle =
    status === 'streaming' ? 'Writing the answer…'
    : status !== 'done' ? ''
    : sources.length ? `Based on ${count(sources.length, 'passage')} in ${inDocs(sources)}`
    : 'No source cited'
  const body = <AnswerText key="body" text={msg.content} sources={sources} streaming={status === 'streaming'} openId={openId} onCite={onCite} />

  return (
    <article className="turn">
      <div className="turn-ask">
        <p className="sr-only">Your question</p>
        <h2 className="turn-q" dir="auto">{msg.question}</h2>
      </div>
      <div className="answer" data-status={status} data-kind={refused ? 'refusal' : 'answer'}>
        {!refused && status !== 'error' && (
          <p className="answer-head"><b translate="no">Sanad</b>{subtitle && <span className="meta">{subtitle}</span>}</p>
        )}
        {status === 'pending' && <Pending slow={msg.slow} />}
        {status === 'error' && <ErrorBlock msg={msg} isLast={isLast} onRetry={onRetry} onUpload={onUpload} onDemo={onDemo} />}
        {(status === 'streaming' || status === 'done') &&
          (refused ? (
            <div className="refusal">
              <p className="refusal-label"><CircleMinus aria-hidden /> no answer invented</p>
              <h3 className="title">I can’t find this information in the documents.</h3>
              {body}
              {retrieved.length > 0 && <p className="meta">Checked the {count(retrieved.length, 'closest passage')} in {inDocs(retrieved)}</p>}
            </div>
          ) : (
            body
          ))}
        {next.length > 0 && (
          <div className="refusal-next">
            <p className="meta">You could ask instead</p>
            {next.map(({ q, lang }) => (
              <button key={q} type="button" onClick={() => onAsk(q)} className="question-card" lang={lang.toLowerCase()}>{q}</button>
            ))}
          </div>
        )}
        {status === 'done' && <Actions msg={msg} announce={announce} />}
        {sources.length > 0 && <Sources sources={sources} openId={openId} onCite={onCite} />}
      </div>
    </article>
  )
}
