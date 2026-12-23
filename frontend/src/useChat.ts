import { useCallback, useRef, useState } from 'react'
import { streamChat, type ChatDone, type Collection } from './api'
import type { ChatMessage } from './components/Message'

const HISTORY_MESSAGES = 12 // last 6 turns

/** The fields of the final event that the thread shows. */
export const fromDone = (e: ChatDone): Partial<ChatMessage> => ({
  content: e.answer,
  sources: e.sources,
  retrieved: e.retrieved,
  notFound: e.not_found,
  latencyMs: e.latency_ms,
  cached: e.cached,
})

export function useChat(collection: Collection, initial: ChatMessage[] = []) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial)
  const abort = useRef<AbortController | null>(null)
  const busy = messages.some((m) => m.status === 'pending' || m.status === 'streaming')

  const patch = (id: string, p: Partial<ChatMessage> | ((m: ChatMessage) => Partial<ChatMessage>)) =>
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, ...(typeof p === 'function' ? p(m) : p) } : m)))

  const ask = useCallback(
    async (question: string, base?: ChatMessage[]) => {
      const prior = base ?? messages
      const history = prior
        .filter((m) => m.status === 'done' && m.content)
        .slice(-HISTORY_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content }))
      const id = crypto.randomUUID()
      setMessages([
        ...prior,
        { id: `${id}-q`, role: 'user', content: question, status: 'done' },
        { id, role: 'assistant', content: '', status: 'pending', question },
      ])
      const ctrl = new AbortController()
      abort.current = ctrl
      try {
        await streamChat(
          { question, history, collection },
          (e) => {
            if (e.type === 'token') patch(id, (m) => ({ content: m.content + e.text, status: 'streaming' }))
            else if (e.type === 'done')
              patch(id, { ...fromDone(e), status: 'done' })
            else patch(id, { status: 'error', error: { code: e.code, message: e.message } })
          },
          ctrl.signal,
        )
        // stream ended without a final event (connection cut)
        patch(id, (m) => (m.status === 'done' || m.status === 'error' ? {} : { status: 'error', error: { code: 'network', message: '' } }))
      } catch (err) {
        if ((err as Error).name === 'AbortError') patch(id, (m) => ({ status: m.content ? 'done' : 'error', error: { code: 'stopped', message: 'Stopped.' } }))
        else patch(id, { status: 'error', error: { code: 'network', message: '' } })
      }
    },
    [messages, collection],
  )

  const retry = useCallback(
    (question: string) => {
      // drop the failed exchange (user question + error bubble), then ask again
      const idx = messages.findLastIndex((m) => m.role === 'assistant' && m.status === 'error')
      void ask(question, idx > 0 ? messages.slice(0, idx - 1) : messages)
    },
    [messages, ask],
  )

  const stop = () => abort.current?.abort()
  const reset = () => {
    abort.current?.abort()
    setMessages([])
  }

  return { messages, busy, ask, retry, stop, reset }
}
