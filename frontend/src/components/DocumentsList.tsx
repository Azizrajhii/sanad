import { ChevronRight, FileText, FileUp, ShieldCheck } from 'lucide-react'
import type { DocMeta } from '../api'

interface Props {
  docs: DocMeta[] | null
  failed: boolean
  isSession: boolean
  openDocId?: string
  onOpen: (d: DocMeta) => void
  onUpload: (opener: HTMLElement) => void
  onRetry: () => void
}

export function DocumentsList({ docs, failed, isSession, openDocId, onOpen, onUpload, onRetry }: Props) {
  return (
    <div className="h-full overflow-y-auto px-5 py-6 lg:px-[clamp(22px,3vw,48px)] lg:py-8">
      <p className="label label-accent">{isSession ? 'Private session' : 'Knowledge base'}</p>
      <h2 className="title mt-2">{isSession ? 'Your document' : 'Company documents'}<span className="period" aria-hidden>.</span></h2>
      <p className="mt-2 text-sm text-pretty text-(--muted)">
        {isSession ? 'The PDF you uploaded, indexed for your session only.' : 'Sanad answers only from these PDFs of the fictional company Nova Systems.'}
      </p>
      {failed && (
        <div role="alert" className="mt-6 flex flex-wrap items-center gap-3 text-sm">
          <p className="text-(--danger)">Couldn’t load the document list.</p>
          <button type="button" onClick={onRetry} className="btn">Retry</button>
        </div>
      )}
      {docs?.length === 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
          <p>No document yet.</p>
          <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn"><FileUp className="size-4" aria-hidden /> Try your own PDF</button>
        </div>
      )}
      {docs === null && !failed && (
        <div role="status" aria-label="Loading documents" className="mt-6 border-t border-(--line)">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="doc-row">
              <span className="h-11 w-10 rounded bg-(--surface-3)" />
              <span className="grid flex-1 gap-2">
                <span className="h-4 w-3/4 rounded bg-(--surface-3)" />
                <span className="h-3 w-1/3 rounded bg-(--surface-3)" />
              </span>
            </div>
          ))}
        </div>
      )}
      {!!docs?.length && (
        <>
          <div className="label mt-6 flex justify-between border-y border-(--line) py-3">
            <p className="flex items-center gap-2"><span className="dot" aria-hidden />Indexed</p>
            <p>{docs.length} {docs.length === 1 ? 'file' : 'files'}</p>
          </div>
          <ul>
            {docs.map((d) => (
              <li key={d.doc_id}>
                <button type="button" onClick={() => onOpen(d)} className="doc-row" aria-current={d.doc_id === openDocId || undefined}>
                  <span className="file-icon"><FileText className="size-5" strokeWidth={1.75} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="doc-title line-clamp-2 text-sm font-semibold wrap-anywhere" title={d.title}>{d.title}</span>
                    <span className="meta mt-1 block">{d.pages === 1 ? '1 page' : `${d.pages} pages`}<span className="sep"> {d.language.toUpperCase()}</span></span>
                  </span>
                  <ChevronRight className="doc-chevron size-4 flex-none text-(--faint)" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="card footnote mt-6">
        <ShieldCheck className="size-4" aria-hidden />
        {isSession ? 'Your file is temporary: it is deleted after 1 hour.' : 'Demo content is fictional and created for this demonstration. No real company data is used.'}
      </p>
    </div>
  )
}
