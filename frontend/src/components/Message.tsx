import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, Copy, FileText, RotateCcw, Search, ShieldCheck, UserRound, Zap } from 'lucide-react'
import type { ApiError, Source } from '../api'
import { AnswerText } from './AnswerText'
import { SUGGESTIONS } from './EmptyState'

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

const ERROR_TITLE: Record<string, string> = {
  expired: 'Your PDF has expired.',
  network: 'The connection was cut.',
  http: 'The question didn’t go through.',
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
      <p className="answer-pending-status text-sm text-(--muted)">{slow ? 'Still working. A new question can take a few seconds.' : 'Searching the documents…'}</p>
      <div aria-hidden>
        {['w-full', 'w-11/12', 'w-2/3'].map((w) => <div key={w} className={`mt-3 h-3 rounded bg-(--surface-3) ${w}`} />)}
      </div>
    </div>
  )
}

function ErrorBlock({ msg, isLast, onRetry, onUpload, onDemo }: Pick<Props, 'msg' | 'isLast' | 'onRetry' | 'onUpload' | 'onDemo'>) {
  const error = msg.error ?? { code: '', message: '' }
  const stopped = error.code === 'stopped'
  return (
    <div className="answer-error" role={stopped ? undefined : 'alert'}>
      {!stopped && (
        <>
          <span className="state-icon"><Zap className="size-5" aria-hidden /></span>
          <h3 className="title">{ERROR_TITLE[error.code] ?? 'We hit a small pause.'}</h3>
        </>
      )}
      <p className="text-sm leading-relaxed text-(--muted)">{errorText(error)}</p>
      {/* Retry replaces the last exchange, so only the last turn offers it. */}
      {isLast && (
        <div className="flex flex-wrap gap-2">
          {error.code === 'expired' ? (
            <>
              <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn btn-primary">Upload it again</button>
              <button type="button" onClick={onDemo} className="btn">Back to the demo</button>
            </>
          ) : (
            <button type="button" onClick={() => onRetry(msg.question!)} className="btn btn-primary" aria-label="Retry this question">
              <RotateCcw className="size-4" aria-hidden /> Retry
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
      <div className="label mb-2.5 flex justify-between">
        <h3>Referenced passages</h3>
        <p>{count(sources.length, 'source')}</p>
      </div>
      {sources.map((s) => (
        <button key={s.id} type="button" className="card source" data-open={openId === s.id} aria-current={openId === s.id || undefined} onClick={(e) => onCite(s, e.currentTarget)}>
          <span className="flex items-center gap-2">
            <span className="source-n">[{s.id}]</span>
            <span className="label">Source excerpt</span>
            <ArrowUpRight className="ms-auto size-4 text-(--faint)" aria-hidden />
          </span>
          <span className="mt-1.5 line-clamp-2 text-[13px] font-bold wrap-anywhere" title={s.doc_title}>{s.doc_title}</span>
          <span className="meta block wrap-anywhere">
            Page {s.page}<span className="sep"> Paragraph {s.paragraph_index}</span>{s.section && <span className="sep"> {s.section}</span>}
          </span>
          <span className="source-excerpt line-clamp-3" dir="auto">{s.snippet}</span>
          <span className="flex items-center gap-1.5 border-t border-(--line) pt-2 text-xs text-(--accent-text)">
            <FileText className="size-3.5" aria-hidden /> Open in document
          </span>
        </button>
      ))}
      <p className="mt-3.5 flex items-center gap-1.5 text-xs text-(--green)"><ShieldCheck className="size-3.5 flex-none" aria-hidden /> Open a source to check the claim in the PDF.</p>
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
    <div className="answer-actions">
      <button type="button" onClick={() => void copy()} className="copy-answer" data-state={state} title="Copy the answer with its sources">
        <span className="copy-icons" aria-hidden>
          <Copy className="copy-icon size-3.5" />
          <Check className="copy-check size-3.5" />
        </span>
        <span className="copy-labels">
          <span data-label="idle">Copy answer</span>
          <span data-label="copied" aria-hidden>Copied</span>
          <span data-label="error" aria-hidden>Copy failed</span>
        </span>
      </button>
      <p className="meta flex flex-wrap gap-x-4">
        {msg.error?.code === 'stopped' && <span>Stopped before the end</span>}
        {msg.latencyMs !== undefined && (
          <span className="inline-flex items-center gap-1.5"><Zap className="size-3.5 text-(--accent)" aria-hidden /> Answered in {(msg.latencyMs / 1000).toFixed(1)} s</span>
        )}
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
  const stopped = msg.error?.code === 'stopped'
  const subtitle =
    status === 'streaming' ? 'Writing the answer…'
    : status !== 'done' ? ''
    : sources.length ? `Based on ${count(sources.length, 'passage')} in ${inDocs(sources)}`
    : 'No source cited'
  const body = <AnswerText key="body" text={msg.content} sources={sources} streaming={status === 'streaming'} openId={openId} onCite={onCite} />

  return (
    <article className="turn">
      <div className="turn-ask">
        <span className="avatar" aria-hidden><UserRound className="size-4" /></span>
        <div className="min-w-0">
          <p className="label">Your question</p>
          <h2 className="turn-q" dir="auto">{msg.question}</h2>
        </div>
      </div>
      <div className="answer" data-status={status} data-kind={refused ? 'refusal' : 'answer'}>
        {!refused && status !== 'error' && (
          <div className="answer-head">
            <img src="/favicon.svg" alt="" width="30" height="30" />
            <div>
              <p className="label flex flex-wrap gap-x-2.5">
                Sanad
                {status === 'done' && sources.length > 0 && !stopped && <span className="label-green"><ShieldCheck className="size-3.5" aria-hidden /> Cited answer</span>}
              </p>
              {subtitle && <p className="text-xs text-(--muted)">{subtitle}</p>}
            </div>
          </div>
        )}
        {status === 'pending' && <Pending slow={msg.slow} />}
        {status === 'error' && <ErrorBlock msg={msg} isLast={isLast} onRetry={onRetry} onUpload={onUpload} onDemo={onDemo} />}
        {(status === 'streaming' || status === 'done') &&
          (refused ? (
            <div className="refusal">
              <span className="state-icon"><Search className="size-5" aria-hidden /></span>
              <p className="label flex flex-wrap gap-x-2.5">Sanad <span className="label-green"><ShieldCheck className="size-3.5" aria-hidden /> no answer invented</span></p>
              <h3 className="title">I can’t find this information in the documents.</h3>
              {body}
              {retrieved.length > 0 && (
                <p className="card refusal-searched meta">
                  <span className="dot" aria-hidden />
                  <span>Checked the <b>{count(retrieved.length, 'closest passage')}</b> in <b>{inDocs(retrieved)}</b></span>
                </p>
              )}
            </div>
          ) : (
            body
          ))}
        {next.length > 0 && (
          <div className="refusal-next">
            <p className="label">You could ask instead</p>
            {next.map(({ q }) => (
              <button key={q} type="button" onClick={() => onAsk(q)} className="card followup">{q} <ArrowUpRight className="size-4 flex-none" aria-hidden /></button>
            ))}
          </div>
        )}
        {status === 'done' && <Actions msg={msg} announce={announce} />}
        {sources.length > 0 && <Sources sources={sources} openId={openId} onCite={onCite} />}
      </div>
    </article>
  )
}
