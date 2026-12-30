import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { examples, refusal, retrieved, summary } from '../data/proof'
import { DemoLabel, Num } from '../components/Brand'
import { External } from '../components/Footer'
import { Passage, RecordedAnswer } from '../components/Proof'

const { q25 } = examples

interface Node { name: string; says: string; term: string; example: ReactNode; wide?: boolean }

const ADD: Node[] = [
  { name: 'Upload the file', says: 'The size, page count and file type are checked. It needs readable text and no password.', term: 'File checks', example: 'Employee Handbook, 5 pages' },
  { name: 'Read the pages', says: 'The text, the headings and the position of every paragraph are read.', term: 'PyMuPDF parsing', example: 'Page 2' },
  { name: 'Cut into passages', says: 'The text is split by section. A passage never runs across two pages.', term: 'Chunking', example: '3.1 Duration' },
  { name: 'Turn meaning into numbers', says: 'Each passage becomes a list of 768 numbers, so texts with similar meaning can be found.', term: 'Gemini embeddings', example: `${summary.passages} passages in the demo` },
]
const ASK: Node[] = [
  {
    name: 'Search twice', says: 'One search compares meaning, one matches words. Their rankings are merged and the best 6 passages are kept.', term: 'Vector search, BM25, rank fusion', wide: true,
    example: (
      <>
        <span className="two-searches"><span>By meaning</span><span>By words</span></span>
        <span>The 6 passages found for “{q25.question}”</span>
        <span className="found">{retrieved.map((r) => <span key={r.id} data-cited={r.id === q25.source.id || undefined}><b>{r.id}</b><span>{r.section.split(' › ').pop()}</span></span>)}</span>
      </>
    ),
  },
  { name: 'Write with rules', says: 'Gemini gets the question and the 6 passages, with the rule to answer only from them and cite them.', term: 'Gemini 3.5 Flash-Lite', example: <RecordedAnswer text={q25.answer} plain /> },
  { name: 'Check the citations', says: 'Numbers that match no passage are removed. An answer with no citation is written again once.', term: 'Citation validation', example: <span className="flex items-center gap-2"><Num n={q25.source.id} /> Citation {q25.source.id}</span> },
  { name: 'Mark the paragraph', says: 'Click the citation and the page opens with that paragraph marked.', term: 'PDF highlight', example: <span className="mini-page"><b>3.1 Duration, page 2</b><Passage n={q25.source.id}>{q25.source.snippet}</Passage></span> },
]

const Lane = ({ id, title, nodes, start }: { id: string; title: string; nodes: Node[]; start: number }) => (
  <div className="flow-lane">
    <h3 id={id}>{title}</h3>
    <ol start={start} aria-labelledby={id}>
      {nodes.map((n, i) => (
        <li key={n.name} className="flow-node">
          <span className="step-n" aria-hidden>{start + i}</span>
          <h4>{n.name}</h4>
          <p>{n.says}</p>
          <p className="meta">{n.term}</p>
          <div className="flow-example">{n.example}</div>
        </li>
      ))}
    </ol>
  </div>
)

const STACK = [
  ['API', 'FastAPI and Uvicorn, with Server-Sent Events'],
  ['PDF reading', 'PyMuPDF'],
  ['Embeddings', 'Gemini gemini-embedding-001, 768 dimensions'],
  ['Search', 'NumPy cosine similarity and rank_bm25, merged by rank fusion'],
  ['Language model', 'Gemini gemini-3.5-flash-lite, with gemini-3.5-flash as backup'],
  ['Frontend', 'React 19, TypeScript, Vite, Tailwind CSS 4, react-pdf'],
  ['Tests', 'pytest and Playwright'],
  ['Hosting', 'One Docker image on Render’s free plan'],
]

export default function HowItWorks() {
  return (
    <div className="page how">
      <header className="page-head">
        <h1>Why you can check every answer</h1>
        <p>Sanad searches your documents first, then writes from what it found. Each citation leads back to the paragraph, so you don’t have to take its word.</p>
      </header>
      <section className="flow" aria-labelledby="flow-title">
        <h2 id="flow-title">The path of an answer</h2>
        <Lane id="lane-add" title="When a PDF is added" nodes={ADD} start={1} />
        <Lane id="lane-ask" title="When you ask" nodes={ASK} start={5} />
        <DemoLabel />
      </section>
      <section aria-labelledby="rules-title">
        <h2 id="rules-title">Rules that keep it honest</h2>
        <dl className="rules">
          <div><dt>Only from the documents</dt><dd>The model is told to use the passages it was given and nothing else. Applied at step 6.</dd></div>
          <div><dt>Citations are checked</dt><dd>Facts must carry a citation, and a number with no matching passage is removed. Applied at step 7.</dd></div>
          <div>
            <dt>It can say no</dt>
            <dd>When the passages don’t answer the question, Sanad says the information isn’t in the documents. Applied at step 6.<div className="refusal"><p className="qa-q">{refusal.question}</p><p>{refusal.answer}</p></div></dd>
          </div>
          <div><dt>Text in a PDF is data</dt><dd>Instructions written inside a document are not to be obeyed. Tested with a PDF that tries to give orders, which is a safeguard and not a guarantee. Applied at step 6.</dd></div>
        </dl>
      </section>
      <section id="privacy" className="privacy" aria-labelledby="privacy-title">
        <h2 id="privacy-title">What happens to your PDF</h2>
        <div>
          <ul>
            <li>It is used only in your session.</li>
            <li>It is deleted within about an hour, or when the server restarts.</li>
            <li>Its text is processed by Google’s Gemini API, for search and for answers. Your questions are sent there too.</li>
            <li>Server logs don’t record your questions or the text of your document.</li>
          </ul>
          <p><strong>Don’t upload confidential files.</strong></p>
        </div>
      </section>
      <section aria-labelledby="stack-title">
        <h2 id="stack-title">What it’s built with</h2>
        <table className="table stack-table">
          <thead><tr><th scope="col">Part</th><th scope="col">Technology</th></tr></thead>
          <tbody>{STACK.map(([part, tech]) => <tr key={part}><th scope="row">{part}</th><td>{tech}</td></tr>)}</tbody>
        </table>
        <External href="https://github.com/Azizrajhii/sanad">Read the code on GitHub</External>
      </section>
      <div className="actions page-cta">
        <Link to="/demo" className="btn btn-primary btn-lg">Try the live demo</Link>
        <Link to="/evaluation" className="link">See the evaluation</Link>
      </div>
    </div>
  )
}
