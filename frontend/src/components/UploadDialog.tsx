import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, FileUp, Loader2, ShieldCheck, X } from 'lucide-react'
import { uploadPdf, type DocMeta } from '../api'

const MAX_BYTES = 10 * 1024 * 1024
const STAGE: Record<string, string> = { upload: 'Uploading…', parsing: 'Reading pages…', embedding: 'Indexing passages…', done: 'Ready!' }

interface Props {
  onClose: () => void
  onDone: (doc: DocMeta) => void
}

export function UploadDialog({ onClose, onDone }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const busy = stage !== null && stage !== 'done'

  useEffect(() => {
    dialog.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function handle(file: File | undefined) {
    if (!file || busy) return
    setError(null)
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setError('Please choose a PDF file.')
    if (file.size > MAX_BYTES) return setError('This file is larger than 10 MB.')
    setStage('upload')
    setProgress(0.03)
    try {
      await uploadPdf(file, (e) => {
        if (e.stage === 'error') {
          setStage(null)
          setError(e.message ?? 'Upload failed.')
        } else if (e.stage === 'done' && e.doc) {
          setStage('done')
          setProgress(1)
          const doc = e.doc
          setTimeout(() => onDone(doc), 600)
        } else {
          setStage(e.stage)
          setProgress(e.progress ?? 0)
        }
      })
    } catch {
      setStage(null)
      setError('Connection lost during upload. Please try again.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => !busy && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl bg-white p-6 shadow-2xl outline-none sm:rounded-2xl dark:bg-slate-900"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 id="upload-title" className="text-lg font-semibold">Try your own PDF</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Ask questions about your document and get cited answers.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        {stage === null ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              void handle(e.dataTransfer.files[0])
            }}
            className={`flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition ${dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' : 'border-slate-300 hover:border-indigo-400 dark:border-slate-700'}`}
          >
            <FileUp className="size-8 text-indigo-500" aria-hidden />
            <span className="text-sm font-medium">Drop a PDF here or click to choose</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">PDF with selectable text · max 10 MB · max 50 pages</span>
          </button>
        ) : (
          <div className="rounded-xl bg-slate-50 p-5 dark:bg-slate-800/60" aria-live="polite">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              {stage === 'done' ? <CheckCircle2 className="size-4 text-emerald-500" aria-hidden /> : <Loader2 className="size-4 animate-spin text-indigo-500" aria-hidden />}
              {STAGE[stage] ?? 'Working…'}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full rounded-full bg-indigo-500 transition-all duration-300" style={{ width: `${Math.max(progress, 0.03) * 100}%` }} />
            </div>
          </div>
        )}
        <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => void handle(e.target.files?.[0])} data-testid="upload-input" />
        {error && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        <p className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="mt-px size-4 shrink-0 text-emerald-500" aria-hidden />
          Your file is temporary: it is used only in your session, never shared or kept, and deleted automatically after 1 hour or when the server restarts.
        </p>
      </div>
    </div>
  )
}
