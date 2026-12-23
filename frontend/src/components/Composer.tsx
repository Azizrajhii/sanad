import { useEffect, useRef, useState } from 'react'
import { ArrowUp, CircleAlert, Square } from 'lucide-react'

const MAX = 1000

interface Props {
  busy: boolean
  isSession: boolean
  onSend: (q: string) => void
  onStop: () => void
}

export function Composer({ busy, isSession, onSend, onStop }: Props) {
  const [value, setValue] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const length = value.length
  const swapped = useRef(false) // the icon fades on send/stop, not on page load
  if (busy) swapped.current = true

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [value])

  function submit() {
    const q = value.trim()
    if (!q || busy) return
    onSend(q)
    setValue('')
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="composer">
        <label htmlFor="question" className="sr-only">Your question</label>
        <textarea
          id="question"
          ref={ref}
          rows={1}
          value={value}
          maxLength={MAX}
          dir="auto"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder={isSession ? 'Ask a question about your PDF…' : 'Ask a question about the documents…'}
        />
        {/* One button for both jobs, so focus survives the swap. preventDefault: "stop" must not submit a draft. */}
        <button
          type="submit"
          className="composer-send"
          onClick={(e) => {
            if (!busy) return
            e.preventDefault()
            onStop()
          }}
          aria-disabled={!busy && !value.trim()}
          aria-label={busy ? 'Stop generating' : 'Send question'}
        >
          {busy ? <Square key="stop" className="size-4 fill-current" aria-hidden /> : <ArrowUp key="send" className="size-5" strokeWidth={1.75} style={swapped.current ? undefined : { animation: 'none' }} aria-hidden />}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-2 font-ctl text-meta tracking-wide text-ink-muted empty:hidden">
        <p className="hidden md:block">Enter sends, Shift+Enter adds a line</p>
        <p className="hidden md:block">Answers come only from the documents. Check the cited sources.</p>
        {length >= MAX * 0.8 && (
          <p className="composer-count ms-auto inline-flex items-center gap-1 tabular-nums" data-level={length >= MAX ? 'max' : length >= MAX * 0.9 ? 'warn' : undefined}>
            {length >= MAX && <CircleAlert className="size-4" strokeWidth={1.75} aria-hidden />}
            {length} / {MAX}
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {length >= MAX ? 'Character limit reached. The question can be 1,000 characters at most.' : length >= MAX * 0.9 ? '100 characters left' : ''}
      </p>
    </form>
  )
}
