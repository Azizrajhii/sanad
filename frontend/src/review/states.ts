// Review switches (?state=…): every state of the UI without waiting for, or calling, the chat API.
// Answers are real final events recorded from the local backend (fixtures.json); nothing here is written by hand
// except the length test of ?state=long.
import { documentUrl, type ApiError, type ChatDone, type DocMeta } from '../api'
import type { ChatMessage } from '../components/Message'
import type { ViewerTarget } from '../components/PdfViewer'
import { fromDone } from '../useChat'
import fixtures from './fixtures.json'

export interface ReviewState {
  messages?: ChatMessage[]
  target?: ViewerTarget
  sessionDoc?: DocMeta
  docs?: () => Promise<DocMeta[]>
  sheet?: boolean
  upload?: string
}

type Recorded = { question: string; done: ChatDone }
const REC = fixtures as unknown as Record<'conge' | 'refusal' | 'refund' | 'probation' | 'preavis', Recorded>

const turn = ({ question, done }: Recorded, extra: Partial<ChatMessage> = {}): ChatMessage[] => {
  const id = crypto.randomUUID()
  return [
    { id: `${id}-q`, role: 'user', content: extra.question ?? question, status: 'done' },
    { id, role: 'assistant', question, ...fromDone(done), status: 'done', ...extra } as ChatMessage,
  ]
}
const blank = { content: '', sources: undefined, retrieved: undefined, notFound: undefined, latencyMs: undefined, cached: undefined }
const partial = (r: Recorded) => ({ ...blank, content: r.done.answer.slice(0, Math.round(r.done.answer.length * 0.6)) })
const error = (code: string): ApiError => ({ code, message: code === 'rate_limit' ? 'Too many requests, please retry in 12 s.' : code === 'http' ? 'Your question is empty or too long. The limit is 1,000 characters.' : '' })

const TITLE = 'Employee Handbook Nova EN'
const uploaded: DocMeta = { doc_id: 'upload-review', title: TITLE, pages: 5, language: 'en' }

export function reviewState(params: URLSearchParams): ReviewState {
  const theme = params.get('theme')
  if (theme) document.documentElement.classList.toggle('dark', theme === 'dark')

  switch (params.get('state')) {
    case 'pending': return { messages: turn(REC.conge, { ...blank, status: 'pending', slow: false }) }
    case 'pending-slow': return { messages: turn(REC.conge, { ...blank, status: 'pending', slow: true }) }
    case 'streaming': return { messages: turn(REC.conge, { ...partial(REC.conge), status: 'streaming' }) }
    case 'stopped': return { messages: turn(REC.refund, { ...partial(REC.refund), error: error('stopped') }) }
    case 'answer': return { messages: turn(REC.conge) }
    case 'answer-open': {
      const messages = turn(REC.conge)
      const s = REC.conge.done.sources[0]
      return { messages, target: { docId: s.doc_id, title: s.doc_title, url: documentUrl(s.doc_id, 'demo'), page: s.page, bboxes: s.bboxes, cite: s, nonce: 1, citeKey: `${messages[1].id}:${s.id}` } }
    }
    case 'refusal': return { messages: turn(REC.refusal) }
    case 'error': return { messages: turn(REC.conge, { ...blank, status: 'error', error: error(params.get('code') ?? 'unavailable') }) }
    case 'thread': return { messages: [REC.conge, REC.refusal, REC.preavis].flatMap((r) => turn(r)) }
    case 'long': return {
      sessionDoc: { ...uploaded, title: `${TITLE} `.repeat(5).slice(0, 120) },
      docs: () => Promise.resolve([uploaded]),
      messages: turn(REC.refund, { question: `${'x'.repeat(200)} ${`${REC.preavis.question} `.repeat(20)}`.slice(0, 1000) }),
    }
    case 'session': return { sessionDoc: uploaded, docs: () => Promise.resolve([uploaded]) }
    case 'docs-loading': return { docs: () => new Promise(() => {}), sheet: true }
    case 'docs-error': return { docs: () => Promise.reject({ code: 'http', message: '' }), sheet: true }
    case 'viewer-error': return { target: { docId: 'missing', title: 'Missing document', url: documentUrl('missing', 'demo'), page: 1, bboxes: [], nonce: 1 } }
    case 'sheet': return { sheet: true }
    case 'upload': return { upload: params.get('stage') ?? 'idle' }
    default: return {}
  }
}
