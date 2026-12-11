import { FileText, Upload } from 'lucide-react'
import type { DocMeta } from '../api'

const LANG: Record<string, string> = { fr: 'Français', en: 'English', 'fr/en': 'Français + English', ar: 'العربية' }

interface Props {
  docs: DocMeta[] | null
  error: string | null
  isSession: boolean
  onOpen: (d: DocMeta) => void
  onUpload: () => void
}

export function DocumentsList({ docs, error, isSession, onOpen, onUpload }: Props) {
  return (
    <div className="h-full overflow-y-auto p-4">
      <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
        {isSession ? 'Your uploaded document (temporary, deleted after 1 hour).' : 'Sanad answers only from these documents of the fictional company Nova Systems.'}
      </p>
      {error && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{error}</p>}
      <ul className="space-y-2">
        {docs === null && !error
          ? Array.from({ length: 4 }, (_, i) => <li key={i} className="h-[68px] animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800" />)
          : docs?.map((d) => (
              <li key={d.doc_id}>
                <button
                  type="button"
                  onClick={() => onOpen(d)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                    <FileText className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{d.title}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {d.pages} pages · {LANG[d.language] ?? d.language}
                    </span>
                  </span>
                </button>
              </li>
            ))}
      </ul>
      <button
        type="button"
        onClick={onUpload}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-4 text-sm font-medium text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
      >
        <Upload className="size-4" aria-hidden /> Try your own PDF
      </button>
    </div>
  )
}
