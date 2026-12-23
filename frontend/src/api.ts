export type BBox = [number, number, number, number]

export interface Source {
  id: number
  doc_id: string
  doc_title: string
  page: number
  paragraph_index: number
  section: string
  snippet: string
  bboxes: BBox[]
  score: number
}

export interface DocMeta {
  doc_id: string
  title: string
  pages: number
  language: string
}

export type Collection = 'demo' | 'session'

export interface ChatDone {
  type: 'done'
  answer: string
  not_found: boolean
  query: string
  latency_ms: number
  sources: Source[]
  retrieved: Source[]
  cached?: true
}

export interface ApiError {
  code: string
  message: string
}

export type ChatEvent = { type: 'token'; text: string } | ChatDone | ({ type: 'error' } & ApiError)

export interface UploadEvent {
  stage: 'parsing' | 'embedding' | 'done' | 'skipped' | 'error'
  progress?: number
  message?: string
  doc?: DocMeta
}

export function sessionId(): string {
  let id = localStorage.getItem('sanad-session')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('sanad-session', id)
  }
  return id
}

async function errorFrom(res: Response): Promise<ApiError> {
  let message = '' // callers have their own fallback text
  try {
    const body = await res.json()
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    /* non-JSON error body: the caller's fallback is used */
  }
  const code = res.status === 429 ? 'rate_limit' : res.status === 404 ? 'expired' : 'http'
  return { code, message }
}

/** Read a text/event-stream body and call onEvent for each JSON `data:` line. */
async function readSse<T>(res: Response, onEvent: (e: T) => void): Promise<void> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    for (const part of parts) {
      const line = part.split('\n').find((l) => l.startsWith('data: '))
      if (line) onEvent(JSON.parse(line.slice(6)) as T)
    }
  }
}

export async function streamChat(
  body: { question: string; history: { role: 'user' | 'assistant'; content: string }[]; collection: Collection },
  onEvent: (e: ChatEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, session_id: sessionId() }),
    signal,
  })
  if (!res.ok) {
    const error = await errorFrom(res)
    if (res.status === 422 && !error.message) error.message = 'Your question is empty or too long. The limit is 1,000 characters.'
    onEvent({ type: 'error', ...error })
    return
  }
  await readSse(res, onEvent)
}

export async function fetchDocuments(collection: Collection): Promise<DocMeta[]> {
  const res = await fetch(`/api/documents?collection=${collection}&session_id=${sessionId()}`)
  if (!res.ok) throw await errorFrom(res)
  return res.json()
}

export function documentUrl(docId: string, collection: Collection): string {
  return `/api/documents/${encodeURIComponent(docId)}/file?collection=${collection}&session_id=${sessionId()}`
}

export async function uploadPdf(file: File, onEvent: (e: UploadEvent) => void): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  form.append('session_id', sessionId())
  const res = await fetch('/api/upload', { method: 'POST', body: form })
  if (!res.ok) {
    const { code, message } = await errorFrom(res)
    onEvent({ stage: 'error', message: message || (code === 'rate_limit' ? 'Too many uploads for now. Try again in a while.' : undefined) })
    return
  }
  await readSse(res, onEvent)
}
