import { Check, Upload } from 'lucide-react'

export const SUGGESTIONS: { q: string; lang: string }[] = [
  { q: 'Combien de jours de congé par an ?', lang: 'FR' },
  { q: 'What is the refund policy?', lang: 'EN' },
  { q: 'Quel est le préavis de résiliation du contrat ?', lang: 'FR' },
  { q: 'Quelles sont les heures du support ?', lang: 'FR' },
  { q: 'What is the probation period?', lang: 'EN' },
  { q: 'Quel est le salaire du directeur ?', lang: 'FR' },
]

const LANG: Record<string, string> = { FR: 'Français', EN: 'English' }
const REFUSED = 'Quel est le salaire du directeur ?'

export function Suggestion({ q, lang, onAsk }: { q: string; lang: string; onAsk: (q: string) => void }) {
  return (
    <button type="button" onClick={() => onAsk(q)} className="row suggestion" data-kind={q === REFUSED ? 'refusal' : undefined}>
      <span className="font-medium text-balance">{q}</span>
      <span className="font-ctl text-meta tracking-wide text-ink-muted">{LANG[lang]}</span>
      {q === REFUSED && (
        <span className="col-span-full mt-1 flex items-center gap-1.5 font-ctl text-meta tracking-wide text-ink-muted">
          <Check className="size-4 text-ok" strokeWidth={2} aria-hidden />
          <span className="text-balance">Not in the documents. See Sanad refuse.</span>
        </span>
      )}
    </button>
  )
}

interface Props {
  onAsk: (q: string) => void
  onUpload: (opener: HTMLElement) => void
  isSession: boolean
  docTitle?: string
}

export function EmptyState({ onAsk, onUpload, isSession, docTitle }: Props) {
  if (isSession) {
    return (
      <div className="empty py-2 md:py-8">
        <h2 className="line-clamp-3 font-head text-hero tracking-tight text-balance wrap-anywhere">Ask anything about “{docTitle}”</h2>
        <p className="mt-3 text-pretty">Every answer cites its page. If the answer is not in your PDF, Sanad says so.</p>
      </div>
    )
  }
  return (
    <div className="empty md:pt-8">
      <h2 className="font-head text-hero tracking-tight text-balance">Ask Nova Systems’ documents anything</h2>
      <p className="mt-3 max-w-measure text-pretty">
        Sanad reads the HR rules, handbook, client FAQ and service contract of Nova Systems, a fictional company. Every fact comes with its page. Tap a citation number to see the exact passage in the PDF.
      </p>
      <p id="suggestions-label" className="mt-6 mb-2 font-ctl text-ui font-semibold md:mt-8">Try a question</p>
      <div role="group" aria-labelledby="suggestions-label" className="-mx-3 grid sm:grid-cols-2">
        {SUGGESTIONS.map((s) => <Suggestion key={s.q} {...s} onAsk={onAsk} />)}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 text-ui text-ink-muted">
        Also works in Tunisian Derja. Try{' '}
        <button type="button" onClick={() => onAsk('9addech men nhar congé 3andi fel 3am ?')} className="derja-try link">“9addech men nhar congé 3andi fel 3am ?”</button>
      </p>
      <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn mt-4 w-full md:hidden">
        <Upload className="size-5" strokeWidth={1.75} aria-hidden /> Try your own PDF
      </button>
    </div>
  )
}
