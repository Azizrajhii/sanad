import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { Check, CloudUpload, FileText, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { External } from './Footer'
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
          <h2 id="upload-title" className="dialog-title">Try your own PDF</h2>
          <button type="button" onClick={close} disabled={busy} title={busy ? 'Wait until the upload finishes' : undefined} className="btn btn-icon btn-quiet" aria-label="Close">
            <X aria-hidden />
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
            <CloudUpload aria-hidden />
            <b>{dragging ? 'Drop to upload' : 'Drop your PDF here'}</b>
            <span>or <span className="link-look">browse files</span></span>
            <span id="upload-limits" className="meta mt-3">1 PDF, up to 5 MB and 20 pages</span>
          </button>
        ) : (
          <div className="upload-progress">
            {file && (
              <div className="upload-file">
                <FileText aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{file.name}</p>
                  <p className="meta">{(file.size / 1024 / 1024).toFixed(2)} MB, PDF</p>
                </div>
              </div>
            )}
            <ol className="flex flex-wrap justify-between gap-2">
              {STEPS.map(([id, label], i) => (
                <li key={id} className="step" data-state={i < step ? 'done' : i === step ? 'active' : 'todo'}>
                  <span>{i < step ? <Check aria-hidden /> : i === step ? <LoaderCircle className="spin" aria-hidden /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
            <div className="upload-bar" role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="upload-bar-fill" style={{ '--p': progress } as CSSProperties} />
            </div>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{stage && ['Step 1 of 3, sending the file', 'Step 2 of 3, reading the pages', 'Step 3 of 3, preparing the search', 'Your file is ready'][step]}</p>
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
          <p role="alert" className="upload-error">
            <TriangleAlert aria-hidden /> {error}
          </p>
        )}
        <div className="upload-notes">
          <p>Used only in your session and deleted within about an hour, or when the server restarts. Its text is processed by Google’s Gemini API. Don’t upload confidential files.</p>
          {/* a new tab, so a running upload is not lost */}
          <External href="/how-it-works#privacy">How uploads are handled</External>
          <p className="meta">The PDF needs selectable text and no password. A new upload replaces the previous one. Up to 5 uploads an hour.</p>
        </div>
      </div>
    </dialog>
  )
}
