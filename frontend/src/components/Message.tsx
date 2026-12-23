import { useEffect, useState } from 'react'
import { BookOpenText, Check, CircleAlert, Copy, RotateCcw } from 'lucide-react'
import type { ApiError, Source } from '../api'
import { AnswerText } from './AnswerText'
import { SUGGESTIONS, Suggestion } from './EmptyState'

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

function errorText({ code, message }: ApiError): string {
  if (code === 'rate_limit') {
    const seconds = /(\d+)\s*s\b/.exec(message)?.[1]
    return seconds ? `Too many questions in a short time. Try again in ${seconds} s.` : 'Too many questions in a short time. Wait a moment, then try again.'
  }
  if (code === 'unavailable') return 'The AI model is temporarily unavailable. Try again in a moment.'
  if (code === 'network') return 'Connection lost. Check your network, then try again.'
  if (code === 'stopped') return 'Stopped.'
  if (code === 'expired') return message || 'Your uploaded PDF has expired. Files are kept for 1 hour.'
  return message || (code === 'http' ? 'The request failed. Try again.' : 'Something went wrong. Try again.')
}

function copyText(msg: ChatMessage): string {
  const refs = (msg.sources ?? []).map((s) => `[${s.id}] ${s.doc_title}, p. ${s.page}`).join('\n')
  return refs ? `${msg.content}\n\nSources:\n${refs}` : msg.content
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

function Pending({ slow: frozen }: { slow?: boolean }) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 6000)
    return () => clearTimeout(t)
  }, [])
  const slow = frozen ?? late
  return (
    <div className="answer-pending" data-slow={slow || undefined}>
      <p key={String(slow)} className="answer-pending-status text-ui text-ink-muted">{slow ? 'Still working. A new question can take a few seconds.' : 'Searching the documents…'}</p>
      <div className="max-w-measure" aria-hidden>
        {['w-full', 'w-11/12', 'w-2/3'].map((w) => <div key={w} className={`mt-6 h-0.5 bg-rule ${w}`} />)}
      </div>
    </div>
  )
}

function ErrorBlock({ msg, isLast, onRetry, onUpload, onDemo }: Pick<Props, 'msg' | 'isLast' | 'onRetry' | 'onUpload' | 'onDemo'>) {
  const error = msg.error ?? { code: '', message: '' }
  return (
    <div className="answer-error" data-code={error.code} role={error.code === 'stopped' ? undefined : 'alert'}>
      {error.code !== 'stopped' && <CircleAlert className="mt-0.5 size-5 text-err" strokeWidth={1.75} aria-hidden />}
      <div className="col-start-2 grid justify-items-start gap-3">
        <p>{errorText(error)}</p>
        {/* Retry replaces the last exchange, so only the last turn offers it. */}
        {isLast && (
          <div className="flex flex-wrap gap-2">
            {error.code === 'expired' ? (
              <>
                <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn">Upload it again</button>
                <button type="button" onClick={onDemo} className="btn">Back to demo docs</button>
              </>
            ) : (
              <button type="button" onClick={() => onRetry(msg.question!)} className="btn" aria-label="Retry this question">
                <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden /> Retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Sources({ sources, openId, onCite }: { sources: Source[] } & Pick<Props, 'openId' | 'onCite'>) {
  return (
    <section className="sources">
      <h3 className="mb-2 font-ctl text-ui font-semibold">Sources</h3>
      <div className="-mx-3">
        {sources.map((s) => (
          <button key={s.id} type="button" className="row source" data-open={openId === s.id} aria-current={openId === s.id || undefined} onClick={(e) => onCite(s, e.currentTarget)}>
            <span className="source-n pt-px font-cite text-meta font-semibold text-cite">{s.id}</span>
            <span className="grid min-w-0 gap-1">
              <span className="line-clamp-2 text-ui font-semibold wrap-anywhere" title={s.doc_title}>{s.doc_title}</span>
              <span className="flex min-w-0 flex-wrap gap-x-4 text-meta">
                <span className="font-cite font-medium text-cite">Page {s.page}</span>
                <span className="font-cite font-medium text-cite">Paragraph {s.paragraph_index}</span>
                {s.section && <span className="source-section min-w-0 truncate tracking-wide" title={s.section}>{s.section}</span>}
              </span>
              <span className="line-clamp-3 text-ui leading-normal wrap-break-word" dir="auto">{s.snippet}</span>
            </span>
            <BookOpenText className="ms-3 size-4 text-ink-muted" strokeWidth={1.75} aria-hidden />
          </button>
        ))}
      </div>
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
      announce('Copy failed')
    }
  }

  return (
    <div className="answer-actions flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule pt-3 font-ctl text-meta tracking-wide text-ink-muted tabular-nums">
      <button type="button" onClick={() => void copy()} className="btn copy-answer me-auto text-ink" data-state={state} title="Copy the answer with its sources">
        <span className="copy-icons" aria-hidden>
          <Copy className="copy-icon size-4" strokeWidth={1.75} />
          <svg viewBox="0 0 24 24" className="copy-check size-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6 9 17l-5-5" /></svg>
        </span>
        <span className="copy-labels">
          <span data-label="idle">Copy answer</span>
          <span data-label="copied" aria-hidden>Copied</span>
          <span data-label="error" aria-hidden>Copy failed</span>
        </span>
      </button>
      <p className="flex flex-wrap gap-x-4">
        {msg.error?.code === 'stopped' && <span>Stopped before the end</span>}
        {msg.latencyMs !== undefined && <span className="latency">Answered in {(msg.latencyMs / 1000).toFixed(1)} s</span>}
        {msg.cached && <span>pre-computed answer</span>}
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
  const body = <AnswerText key="body" text={msg.content} sources={sources} streaming={status === 'streaming'} openId={openId} onCite={onCite} />

  return (
    <article className="turn">
      <h2 className="turn-q" dir="auto">{msg.question}</h2>
      <div className="answer" data-status={status} data-kind={refused ? 'refusal' : 'answer'} data-stopped={(status === 'done' && msg.error?.code === 'stopped') || undefined}>
        {status === 'pending' && <Pending slow={msg.slow} />}
        {status === 'error' && <ErrorBlock msg={msg} isLast={isLast} onRetry={onRetry} onUpload={onUpload} onDemo={onDemo} />}
        {(status === 'streaming' || status === 'done') &&
          (refused ? (
            <div className="refusal">
              <p className="flex items-start gap-2 font-head text-display text-ok">
                <Check className="size-5 flex-none translate-y-0.5" strokeWidth={2} aria-hidden />
                <span>Not in the documents{'\u00a0'}— <span className="whitespace-nowrap">no answer invented</span></span>
              </p>
              {body}
              {retrieved.length > 0 && (
                <p className="refusal-searched font-ctl text-meta tracking-wide text-ink-muted">
                  Searched {count(retrieved.length, 'passage')} in {count(new Set(retrieved.map((r) => r.doc_id)).size, 'document')}
                </p>
              )}
            </div>
          ) : (
            body
          ))}
        {next.length > 0 && (
          <div className="refusal-next">
            <p className="mb-1 text-ui text-ink-muted">Try a question the documents can answer:</p>
            <div className="-mx-3">{next.map((s) => <Suggestion key={s.q} {...s} onAsk={onAsk} />)}</div>
          </div>
        )}
        {sources.length > 0 && <Sources sources={sources} openId={openId} onCite={onCite} />}
        {status === 'done' && <Actions msg={msg} announce={announce} />}
      </div>
    </article>
  )
}
