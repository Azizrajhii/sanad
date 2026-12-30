import { useEffect, useState, type AnimationEvent } from 'react'
import { Link } from 'react-router'
import { askLink, DOCS, docById, pageThumb } from '../data/documents'
import { context, examples, LANG, refusal, RUN_DATE, seconds, summary as s } from '../data/proof'
import { DemoLabel } from '../components/Brand'
import { Ledger, Passage, PassageLink, RecordedAnswer } from '../components/Proof'
import { SourceContent } from '../components/SourceCard'

const { q25, q15, q29 } = examples
const hero = q25.source
// The hero shows one sentence on a phone and the whole answer from 640px: both end on their citation.
const [firstSentence, secondSentence] = q25.answer.split(/(?<=\[2\]\.) /)
let heroPlayed = false // once per page load: coming back shows the finished state

/** Text up to its last word, then that word with the number and the start of the joining line, never broken apart. */
function HeroSentence({ text, end }: { text: string; end?: boolean }) {
  const body = text.replace(/ \[2\]\.$/, '')
  const cut = body.lastIndexOf(' ') + 1
  return (
    <>
      {body.slice(0, cut)}
      <span className="whitespace-nowrap">
        {body.slice(cut)}{' '}
        <PassageLink source={hero} className="cite" data-open aria-label="Open the source: Employee Handbook, page 2">{hero.id}</PassageLink><span className="cite-after">.</span>
        {end && <span className="hero-run" aria-hidden />}
      </span>
    </>
  )
}

function Hero() {
  const [done, setDone] = useState(() => heroPlayed)
  useEffect(() => {
    heroPlayed = true
  }, [])
  /** After the last stroke the page is still for good: a resize must not replay anything. */
  const finish = (e: AnimationEvent) => {
    if (e.animationName === 'mo-hero-stroke' && (e.target as HTMLElement).style.getPropertyValue('--i') === '2') setDone(true)
  }
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="page">
        <div className="hero-text">
          <h1 id="hero-title">Ask your company documents. Get answers you can check.</h1>
          <p className="hero-sub">Sanad answers from your company PDFs and shows the page and paragraph it used.</p>
          <div className="actions">
            <Link to="/demo" className="btn btn-primary btn-lg">Try the live demo</Link>
            <Link to="/how-it-works" className="link">See how it works</Link>
          </div>
          <DemoLabel />
        </div>
        <div className="hero-visual" data-testid="hero-visual" data-play={done ? 'done' : undefined} onAnimationEnd={finish}>
          <div className="page-fragment">
            <div className="fragment-head"><b>Employee Handbook</b><span>page {hero.page}</span></div>
            <div className="hero-card">
              <p className="hero-q">{q25.question}</p>
              <div className="hero-answer">
                <p className="hero-short"><HeroSentence text={firstSentence} end /></p>
                <p className="hero-full"><HeroSentence text={firstSentence} /> <HeroSentence text={secondSentence} end /></p>
              </div>
              <span className="hero-link" aria-hidden />
            </div>
            <div className="fragment-h">{hero.section.split(' › ')[1]}</div>
            <Passage n={hero.id}>{hero.snippet}</Passage>
            {context.map((c) => <div key={c.heading}><div className="fragment-h">{c.heading}</div><p>{c.text}</p></div>)}
          </div>
        </div>
      </div>
    </section>
  )
}

const LANGUAGES = [['French', q15], ['English', q25], ['Derja', q29]] as const

function Languages() {
  const [on, setOn] = useState(2)
  return (
    <div className="feature-proof">
      <fieldset className="segments">
        <legend className="sr-only">Language of the example</legend>
        {LANGUAGES.map(([label], i) => (
          <label key={label}><input type="radio" name="language" checked={on === i} onChange={() => setOn(i)} /><span>{label}</span></label>
        ))}
      </fieldset>
      <div className="stack">
        {LANGUAGES.map(([label, e], i) => (
          <div key={label} className="qa" data-active={on === i || undefined}>
            <p className="qa-q" dir="auto" lang={LANG[e.lang].tag}>{e.question}</p>
            <RecordedAnswer text={e.answer} lang={LANG[e.lang].tag} />
          </div>
        ))}
      </div>
    </div>
  )
}

const USE_CASES = [
  ['HR handbook', 'HR teams and new hires', 'employee-handbook-nova-en', 1],
  ['Customer FAQ', 'Customer support agents', 'faq-clients-nova', 0],
  ['Contracts', 'Legal and account teams', 'contrat-de-service-nova', 1],
  ['Procedures', 'Operations and staff claiming expenses', 'reglement-interieur-nova', 1],
] as const

export default function Landing() {
  return (
    <>
      <Hero />
      <section className="problem" aria-labelledby="problem-title">
        <div className="page">
          <div className="problem-text">
            <h2 id="problem-title">{s.pages} pages. One paragraph has the answer.</h2>
            <p>The answer is usually written down somewhere. Finding it takes time, so people ask HR or support again.</p>
            <p>A chatbot that shows no source can sound right and be wrong. You need to see where the answer came from.</p>
          </div>
          <div className="page-wall">
            {DOCS.flatMap((d) => Array.from({ length: d.pages }, (_, i) => (
              <span key={`${d.id}${i}`} data-cited={(d.id === hero.doc_id && i + 1 === hero.page) || undefined}>
                <img src={pageThumb(d.id, i + 1)} alt="" width="160" height="226" loading="lazy" />
              </span>
            )))}
          </div>
        </div>
      </section>

      <section className="steps-section" aria-labelledby="steps-title">
        <div className="page">
          <h2 id="steps-title">From PDF to checked answer</h2>
          <ol className="steps">
            <li><span className="step-n" aria-hidden>1</span><h3>Add your PDFs</h3><p>Four demo documents are ready to question. You can also try one PDF of your own.</p></li>
            <li><span className="step-n" aria-hidden>2</span><h3>Ask in your own words</h3><p>Write the question the way you would ask a colleague, in French, English or Tunisian Derja.</p></li>
            <li><span className="step-n" aria-hidden>3</span><h3>Open the source</h3><p>Click a citation number. The document opens on that page with the paragraph marked.</p></li>
          </ol>
          <Link to="/how-it-works" className="link">See how it works</Link>
        </div>
      </section>

      <section className="features" aria-labelledby="features-title">
        <div className="page">
          <h2 id="features-title">Answers you can verify</h2>
          <div className="feature">
            <div><h3>Every answer points to a page</h3><p>Source cards name the document, page and paragraph, with an excerpt. Click one to read the passage in the PDF.</p></div>
            <div className="feature-proof"><PassageLink source={hero} className="source"><SourceContent source={hero} /></PassageLink></div>
          </div>
          <div className="feature feature-flip">
            <div><h3>It says when it can’t answer</h3><p>If the documents don’t hold the answer, Sanad says so and suggests something else to ask.</p></div>
            <div className="feature-proof"><div className="refusal"><p className="qa-q">{refusal.question}</p><p>{refusal.answer}</p></div></div>
          </div>
          <div className="feature">
            <div><h3>French, English and Derja</h3><p>Sanad understands Derja questions. The answer may come in French.</p></div>
            <Languages />
          </div>
          <div className="feature feature-pair">
            <div><h3>Try your own PDF</h3><p>1 PDF, up to 5 MB and 20 pages, deleted within about an hour. Its text is processed by Google’s Gemini API.</p><Link to="/demo?upload=1" className="link">Upload a PDF</Link></div>
            <div><h3>Finds meaning and exact words</h3><p>One search looks for passages that mean the same as your question. Another matches exact words, such as article numbers and amounts.</p></div>
          </div>
        </div>
      </section>

      <section className="use-cases" aria-labelledby="cases-title">
        <div className="page">
          <h2 id="cases-title">For the documents people keep asking about</h2>
          <ul>
            {USE_CASES.map(([name, who, id, i]) => {
              const { q, lang } = docById(id)!.questions[i]
              return (
                <li key={name} className="use-case">
                  <h3>{name}</h3>
                  <p>{who}</p>
                  <Link to={askLink(id, q)} className="link" lang={lang}>{q}</Link>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="proof" aria-labelledby="proof-title">
        <div className="page">
          <div>
            <h2 id="proof-title">Tested on {s.questions} questions</h2>
            <p>{s.questions} questions, {DOCS.length} fictional documents, run on {RUN_DATE}. On the live demo, a first answer can take several seconds.</p>
            <Link to="/evaluation" className="link">See all {s.questions} questions</Link>
          </div>
          <Ledger
            rows={[
              { value: `${s.pageCited}/${s.answerable}`, label: 'answers cite the correct page' },
              { value: `${s.factsFound}/${s.factsTotal}`, label: 'expected facts found in the answers' },
              { value: `${s.refused}/${s.unanswerable}`, label: 'unanswerable questions refused' },
              { value: `${s.wronglyRefused}/${s.answerable}`, label: 'answerable questions wrongly refused' },
              { value: seconds(s.latency, 2), label: 'average answer time in our evaluation run' },
            ]}
          />
        </div>
      </section>

      <section className="band" aria-labelledby="band-title">
        <div className="page">
          <h2 id="band-title">Ask a question, then check the answer on the page.</h2>
          <div className="actions">
            <Link to="/demo" className="btn btn-band btn-lg">Try the live demo</Link>
            <Link to="/documents" className="link">Read the documents first</Link>
          </div>
        </div>
      </section>
    </>
  )
}
