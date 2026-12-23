import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { CircleAlert, FileUp, ShieldCheck, X } from 'lucide-react'
import { uploadPdf, type DocMeta } from '../api'

const MAX_BYTES = 5 * 1024 * 1024
const STAGE: Record<string, string> = { upload: 'Uploading…', parsing: 'Reading pages…', embedding: 'Indexing passages…', done: 'Ready' }

interface Props {
  onClose: () => void
  onDone: (doc: DocMeta) => void
  review?: string // ?stage=…: show that stage, frozen
}

export function UploadDialog({ onClose, onDone, review }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const drop = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState<string | null>(review && review in STAGE ? review : null)
  const [progress, setProgress] = useState(review === 'done' ? 1 : review ? 0.45 : 0)
  const [error, setError] = useState<string | null>(review === 'error' ? 'This file is larger than 5 MB. Choose a smaller PDF.' : null)
  const [dragging, setDragging] = useState(review === 'dragging')
  const busy = stage !== null
  const close = () => window.Motion.closeDialog(dialog.current)

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal()
    drop.current?.focus()
  }, [])

  function fail(message: string) {
    flushSync(() => {
      setStage(null)
      setError(message)
    })
    drop.current?.focus() // the drop zone is back: ready for another file
  }

  async function handle(file: File | undefined) {
    if (!file || busy) return
    setError(null)
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setError('Please choose a PDF file.')
    if (file.size > MAX_BYTES) return setError('This file is larger than 5 MB. Choose a smaller PDF.')
    dialog.current?.focus() // the drop zone is about to be replaced by the progress bar
    setStage('upload')
    setProgress(0.03)
    let settled = false
    try {
      await uploadPdf(file, (e) => {
        if (e.stage === 'error') {
          settled = true
          fail(e.message || 'Upload failed. Try again.')
        } else if (e.stage === 'done' && e.doc) {
          settled = true
          setStage('done')
          setProgress(1)
          const doc = e.doc
          setTimeout(() => onDone(doc), 600)
        } else {
          setStage(e.stage)
          setProgress(e.progress ?? 0)
        }
      })
      if (!settled) fail('Connection lost during upload. Try again.') // stream cut before its last event
    } catch {
      fail('Connection lost during upload. Try again.')
    }
  }

  return (
    <dialog
      ref={dialog}
      className="upload"
      tabIndex={-1}
      aria-labelledby="upload-title"
      data-stage={error ? 'error' : dragging ? 'dragging' : (stage ?? 'idle')}
      onClick={(e) => e.target === e.currentTarget && !busy && close()} // backdrop
      onKeyDown={(e) => e.key === 'Escape' && busy && e.preventDefault()}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // closing the file picker fires a bubbling "cancel" too
        e.preventDefault()
        if (!busy) close()
      }}
      onClose={onClose}
    >
      <div className="grid gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <div>
          <div className="-me-3 -mt-2 flex items-center justify-between">
            <h2 id="upload-title" className="font-head text-display">Try your own PDF</h2>
            <button type="button" onClick={close} disabled={busy} title={busy ? 'Wait until the upload finishes' : undefined} className="btn-icon" aria-label="Close">
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <p className="leading-normal text-pretty">Ask questions about your document and get cited answers.</p>
        </div>
        <p id="upload-limits" className="text-ui leading-normal text-ink-muted text-pretty">
          PDF with selectable text, up to 5 MB and 20 pages, no password. One PDF per session: a new upload replaces the previous one.
        </p>

        {stage === null ? (
          <button
            ref={drop}
            type="button"
            aria-describedby="upload-limits"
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
            className="upload-drop"
          >
            <FileUp className="pointer-events-none size-6" strokeWidth={1.75} aria-hidden />
            <span className="pointer-events-none">{dragging ? 'Drop to upload' : 'Drop a PDF here or click to choose'}</span>
          </button>
        ) : (
          <div className="grid min-h-30 content-center gap-3 border-y border-rule">
            <p key={stage} className="upload-stage text-ui font-medium">{STAGE[stage] ?? 'Working…'}</p>
            <div className="upload-bar" role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="upload-bar-fill" style={{ '--p': progress } as CSSProperties} />
            </div>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{stage && (STAGE[stage] ?? 'Working…')}</p>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            void handle(e.target.files?.[0])
            e.target.value = '' // so the same file can be picked again after an error
          }}
          data-testid="upload-input"
        />
        {error && (
          <p role="alert" className="upload-error flex items-start gap-2 text-ui text-err">
            <CircleAlert className="mt-px size-4 flex-none" strokeWidth={1.75} aria-hidden /> {error}
          </p>
        )}
        <p className="flex items-start gap-3 text-ui leading-normal text-pretty">
          <ShieldCheck className="size-5 flex-none" strokeWidth={1.75} aria-hidden />
          Your file is temporary. It is used only in your session, never shared or kept, and deleted automatically after 1 hour or when the server restarts.
        </p>
      </div>
    </dialog>
  )
}
