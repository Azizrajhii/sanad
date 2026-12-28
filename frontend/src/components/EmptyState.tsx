import { ChevronRight, Languages } from 'lucide-react'

export const SUGGESTIONS: { q: string; lang: string }[] = [
  { q: 'Combien de jours de congé par an ?', lang: 'FR' },
  { q: 'What is the refund policy?', lang: 'EN' },
  { q: 'Quel est le préavis de résiliation du contrat ?', lang: 'FR' },
  { q: 'Quelles sont les heures du support ?', lang: 'FR' },
  { q: 'What is the probation period?', lang: 'EN' },
  { q: 'Quel est le salaire du directeur ?', lang: 'FR' },
]

const REFUSED = 'Quel est le salaire du directeur ?'

interface Props {
  onAsk: (q: string) => void
  isSession: boolean
  docTitle?: string
}

export function EmptyState({ onAsk, isSession, docTitle }: Props) {
  if (isSession) {
    return (
      <div className="empty py-4">
        <p className="label label-accent eyebrow">Your document</p>
        <h2 className="hero line-clamp-4 !text-[clamp(28px,3.4vw,44px)]">Ask anything about “{docTitle}”</h2>
        <p className="empty-copy">Every answer cites its page. If the answer is not in your PDF, Sanad says so.</p>
      </div>
    )
  }
  return (
    <div className="empty">
      <p className="label label-accent eyebrow">Document intelligence</p>
      <h2 className="hero">Answers live in <br /><em>your documents.</em></h2>
      <p className="empty-copy">Ask in your own words. Sanad finds the exact passage, then shows you where it came from.</p>
      <div className="label mb-2 flex justify-between">
        <p id="suggestions-label">Try a question</p>
        <p>{SUGGESTIONS.length} examples</p>
      </div>
      <div role="group" aria-labelledby="suggestions-label" className="question-grid">
        {SUGGESTIONS.map(({ q, lang }, i) => (
          <button key={q} type="button" onClick={() => onAsk(q)} className="card question-card" data-kind={q === REFUSED ? 'refusal' : undefined}>
            <span className="meta self-start" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
            <span className="question-text">{q}{q === REFUSED && <small>Not in the documents</small>}</span>
            <span className="lang">{lang}</span>
            <ChevronRight className="size-3.5 text-(--faint)" aria-hidden />
          </button>
        ))}
      </div>
      <div className="derja">
        <Languages className="mt-0.5 size-4 flex-none text-(--accent)" aria-hidden />
        <p>
          Also works in Tunisian Derja. Try{' '}
          <button type="button" onClick={() => onAsk('9addech men nhar congé 3andi fel 3am ?')} className="derja-try">“9addech men nhar congé 3andi fel 3am ?”</button>
        </p>
      </div>
    </div>
  )
}
