import { BookOpenCheck, Quote, ShieldCheck } from 'lucide-react'

export const SUGGESTIONS: { q: string; lang: string }[] = [
  { q: 'Combien de jours de congé par an ?', lang: 'FR' },
  { q: 'What is the refund policy?', lang: 'EN' },
  { q: 'Quel est le préavis de résiliation du contrat ?', lang: 'FR' },
  { q: 'Quelles sont les heures du support ?', lang: 'FR' },
  { q: 'What is the probation period?', lang: 'EN' },
  { q: 'Quel est le salaire du directeur ?', lang: 'FR' },
]

export function EmptyState({ onAsk, isSession, docTitle }: { onAsk: (q: string) => void; isSession: boolean; docTitle?: string }) {
  if (isSession) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">Ask anything about “{docTitle}”</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Every answer cites the page it comes from. If the answer is not in your PDF, Sanad will say so.</p>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-10">
      <h2 className="text-center text-2xl font-semibold tracking-tight text-balance sm:text-3xl">Ask the company documents anything</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-slate-600 text-pretty dark:text-slate-400">
        Sanad answers questions from Nova Systems’ HR rules, customer FAQ and service contract — and cites the exact page and passage for every fact.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><Quote className="size-3.5 text-indigo-500" aria-hidden /> Page-level citations</span>
        <span className="inline-flex items-center gap-1.5"><BookOpenCheck className="size-3.5 text-indigo-500" aria-hidden /> Click to see the source</span>
        <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-indigo-500" aria-hidden /> Says when it doesn’t know</span>
      </div>
      <p className="mt-8 mb-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Try a question</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map(({ q, lang }) => (
          <button
            key={q}
            type="button"
            onClick={() => onAsk(q)}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium shadow-sm transition hover:-translate-y-px hover:border-indigo-300 hover:shadow focus-visible:outline-2 focus-visible:outline-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
          >
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">{lang}</span>
            <span className="flex-1">{q}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Also works in Tunisian Derja — try <button type="button" onClick={() => onAsk("9addech men nhar congé 3andi fel 3am ?")} className="font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-300">“9addech men nhar congé 3andi fel 3am ?”</button>
      </p>
    </div>
  )
}
