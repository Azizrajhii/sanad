import { CircleMinus } from 'lucide-react'

// backend/app/scripts/build_suggested_cache.py reads the questions from this file: keep the format and the texts.
export const SUGGESTIONS: { q: string; lang: string }[] = [
  { q: 'Combien de jours de congé par an ?', lang: 'FR' },
  { q: 'What is the refund policy?', lang: 'EN' },
  { q: 'Quel est le préavis de résiliation du contrat ?', lang: 'FR' },
  { q: 'Quelles sont les heures du support ?', lang: 'FR' },
  { q: 'What is the probation period?', lang: 'EN' },
  { q: 'Quel est le salaire du directeur ?', lang: 'FR' },
]

const REFUSED = 'Quel est le salaire du directeur ?'
const DERJA = '9addech men nhar congé 3andi fel 3am ?'

interface Props {
  onAsk: (q: string) => void
  isSession: boolean
  docTitle?: string
}

export function EmptyState({ onAsk, isSession, docTitle }: Props) {
  if (isSession) {
    return (
      <div className="empty">
        <h2 className="empty-title">Ask anything about “{docTitle}”</h2>
        <p>Answers cite their page. If the answer is not in your PDF, Sanad says so.</p>
      </div>
    )
  }
  return (
    <div className="empty">
      <h2 className="empty-title">Ask the documents</h2>
      <p>Pick a question or write your own. The answer cites its page and paragraph.</p>
      <div role="group" aria-label="Try a question" className="question-grid">
        {SUGGESTIONS.map(({ q, lang }) => (
          <button key={q} type="button" onClick={() => onAsk(q)} className="question-card">
            <span className="question-text">
              <span lang={lang.toLowerCase()}>{q}</span>
              {q === REFUSED && <small><CircleMinus aria-hidden /> Not in the documents</small>}
            </span>
            <span className="chip">{lang}</span>
          </button>
        ))}
      </div>
      <p className="derja">
        Sanad also understands Tunisian Derja; the answer may come in French. Try{' '}
        <button type="button" onClick={() => onAsk(DERJA)} className="derja-try" lang="aeb-Latn">“{DERJA}”</button>
      </p>
    </div>
  )
}
