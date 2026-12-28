import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { Check, CircleAlert, CloudUpload, FileText, LoaderCircle, ShieldCheck, X } from 'lucide-react'
import { uploadPdf, type DocMeta } from '../api'

const MAX_BYTES = 5 * 1024 * 1024
const STEPS = [['upload', 'Uploading'], ['parsing', 'Reading pages'], ['embedding', 'Indexing']]
const STAGES = [...STEPS.map(([id]) => id), 'done']

interface Props {
  onClose: () => void
  onDone: (doc: DocMeta) => void
  review?: string // ?stage=…: show that stage, frozen
}

export function UploadDialog({ onClose, onDone, review }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const drop = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState<string | null>(review && STAGES.includes(review) ? review : null)
  const [progress, setProgress] = useState(review === 'done' ? 1 : review ? 0.45 : 0)
  const [error, setError] = useState<string | null>(review === 'error' ? 'This file is larger than 5 MB. Choose a smaller PDF.' : null)
  const [dragging, setDragging] = useState(review === 'dragging')
  const [file, setFile] = useState<File | null>(null)
  const busy = stage !== null
  const step = Math.max(STAGES.indexOf(stage ?? ''), 0) // 3 when done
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
    setFile(file)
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
      <div className="grid gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label label-accent">Personal document demo</p>
            <h2 id="upload-title" className="title mt-1.5 !text-2xl">Try your own PDF<span className="period" aria-hidden>.</span></h2>
          </div>
          <button type="button" onClick={close} disabled={busy} title={busy ? 'Wait until the upload finishes' : undefined} className="btn btn-icon" aria-label="Close">
            <X className="size-4" aria-hidden />
          </button>
        </div>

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
            <span className="drop-icon"><CloudUpload className="size-6" aria-hidden /></span>
            <b>{dragging ? 'Drop to upload' : 'Drop your PDF here'}</b>
            <span className="text-[13px] text-(--muted)">or <span className="font-bold text-(--accent-text) underline underline-offset-3">browse files</span></span>
            <span id="upload-limits" className="label mt-4">1 PDF<span className="sep"> max 5 MB</span><span className="sep"> max 20 pages</span></span>
          </button>
        ) : (
          <div className="grid min-h-50 content-center gap-5">
            {file && (
              <div className="card flex items-center gap-3 bg-(--surface-2) p-3">
                <FileText className="size-5 flex-none text-(--accent)" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold">{file.name}</p>
                  <p className="meta">{(file.size / 1024 / 1024).toFixed(2)} MB<span className="sep"> PDF</span></p>
                </div>
              </div>
            )}
            <ol className="flex flex-wrap justify-between gap-2">
              {STEPS.map(([id, label], i) => (
                <li key={id} className="step" data-state={i < step ? 'done' : i === step ? 'active' : 'todo'}>
                  <span>{i < step ? <Check className="size-3" aria-hidden /> : i === step ? <LoaderCircle className="spin size-3" aria-hidden /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
            <div className="upload-bar" role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="upload-bar-fill" style={{ '--p': progress } as CSSProperties} />
            </div>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{stage && (step === STEPS.length ? 'Ready' : STEPS[step][1])}</p>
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
          <p role="alert" className="flex items-start gap-2 text-sm text-(--danger)">
            <CircleAlert className="mt-0.5 size-4 flex-none" aria-hidden /> {error}
          </p>
        )}
        <p className="flex items-start gap-2 text-[13px] text-pretty text-(--green)">
          <ShieldCheck className="mt-0.5 size-4 flex-none" aria-hidden />
          Your file is temporary: used only in your session and deleted after 1 hour, or when the server restarts.
        </p>
        <p className="border-t border-(--line) pt-3 text-xs text-pretty text-(--muted)">
          The PDF needs selectable text and no password. One file per session: a new upload replaces the previous one.
        </p>
      </div>
    </dialog>
  )
}
