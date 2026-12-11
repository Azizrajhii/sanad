import { useState } from 'react'
import { AlertTriangle, Check, Copy, FileText, RotateCcw, SearchX } from 'lucide-react'
import type { ApiError, Source } from '../api'
import { AnswerText } from './AnswerText'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  status: 'pending' | 'streaming' | 'done' | 'error'
  sources?: Source[]
  notFound?: boolean
  latencyMs?: number
  error?: ApiError
  question?: string
}

interface Props {
  msg: ChatMessage
  onCite: (s: Source) => void
  onRetry: (question: string) => void
}

const ERROR_TEXT: Record<string, string> = {
  rate_limit: 'Too many questions in a short time. Please wait a moment and try again.',
  unavailable: 'The AI model is temporarily unavailable. Please try again in a few seconds.',
  network: 'Connection lost. Check your network and try again.',
}

function copyText(msg: ChatMessage): string {
  const refs = (msg.sources ?? []).map((s) => `[${s.id}] ${s.doc_title}, p. ${s.page}`).join('\n')
  return refs ? `${msg.content}\n\nSources:\n${refs}` : msg.content
}

export function Message({ msg, onCite, onRetry }: Props) {
  const [copied, setCopied] = useState(false)

  if (msg.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-[15px] text-white shadow-sm">
          {msg.content}
        </div>
      </div>
    )
  }

  if (msg.status === 'error') {
    return (
      <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div className="flex-1">
          <p>{ERROR_TEXT[msg.error?.code ?? ''] ?? msg.error?.message ?? 'Something went wrong.'}</p>
          {msg.question && msg.error?.code !== 'expired' && (
            <button type="button" onClick={() => onRetry(msg.question!)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-amber-500/20 dark:text-amber-50 dark:ring-amber-500/30">
              <RotateCcw className="size-3.5" aria-hidden /> Retry
            </button>
          )}
        </div>
      </div>
    )
  }

  if (msg.status === 'pending') {
    return (
      <div className="space-y-2.5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800" aria-label="Searching the documents">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Searching the documents…</p>
        <div className="h-3 w-11/12 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    )
  }

  const sources = msg.sources ?? []
  return (
    <div className="group rounded-2xl bg-white p-4 text-[15px] shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
      {msg.notFound && msg.status === 'done' && (
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <SearchX className="size-3.5" aria-hidden /> Not in the documents — no answer invented
        </p>
      )}
      <AnswerText text={msg.content} sources={sources} onCite={onCite} />
      {msg.status === 'streaming' && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-indigo-500" aria-hidden />}

      {sources.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Sources</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {sources.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onCite(s)}
                className="flex min-w-0 gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/50 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-slate-800 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/5"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">{s.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <FileText className="size-3.5 shrink-0 text-slate-400" aria-hidden />
                    <span className="truncate">{s.doc_title}</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-indigo-600 dark:text-indigo-300">
                    Page {s.page} · §{s.paragraph_index}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">{s.snippet}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {msg.status === 'done' && (
        <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(copyText(msg))
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Copied' : 'Copy answer'}
          </button>
          {msg.latencyMs !== undefined && <span>Answered in {(msg.latencyMs / 1000).toFixed(1)} s</span>}
        </div>
      )}
    </div>
  )
}
