import { useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import data from '../data/evaluation.json'
import { docById, DOCS } from '../data/documents'
import { examples, LANG, RUN_DATE, seconds, summary as s } from '../data/proof'
import { DemoLabel } from '../components/Brand'
import { External } from '../components/Footer'
import { Ledger, Passage, PassageLink, RecordedAnswer } from '../components/Proof'

type State = 'correct' | 'partial' | 'refused'
interface Row { id: string; n: number; lang: string; question: string; answer: string; state: State; latency: number; factsFound?: number; factsTotal?: number; missing?: string[]; doc?: string; page?: number }
type Group = (typeof data.groups.language)[number]

const ROWS: Row[] = data.rows.map((r, i) => ({ ...r, n: i + 1 }) as Row)
const STATE: Record<State, string> = { correct: 'Correct', partial: 'Partly correct', refused: 'Correctly refused' }
const countOf = (state: State) => ROWS.filter((r) => r.state === state).length
const VIEWS = { language: data.groups.language, document: data.groups.document }
type View = keyof typeof VIEWS
const groupName = (key: string) => LANG[key]?.label ?? docById(key)?.short ?? 'Not in the documents'
const percent = (part: number, digits = 1) => `${Number((part * 100).toFixed(digits))} %`
const REPO = 'https://github.com/Azizrajhii/sanad/blob/main/eval/'

function Questions() {
  const [view, setView] = useState<View>('language')
  const [n, setN] = useState(ROWS.find((r) => r.state === 'partial')?.n ?? 1)
  const detail = useRef<HTMLDivElement>(null)
  const row = ROWS[n - 1]
  const lang = LANG[row.lang].tag
  return (
    <section id="questions" className="questions" aria-labelledby="questions-title">
      <div className="questions-main">
        <div className="questions-head">
          <h2 id="questions-title">All {ROWS.length} questions</h2>
          <fieldset className="segments">
            <legend className="sr-only">Group by</legend>
            {(['language', 'document'] as const).map((v) => (
              <label key={v}><input type="radio" name="group" checked={view === v} onChange={() => setView(v)} /><span>{v === 'language' ? 'Language' : 'Document'}</span></label>
            ))}
          </fieldset>
        </div>
        {/* Both views share one grid cell, so switching moves nothing. */}
        <div className="stack">
          {(Object.keys(VIEWS) as View[]).map((v) => (
            <fieldset key={v} className="qview" data-active={view === v || undefined}>
              <legend className="sr-only">All {ROWS.length} questions</legend>
              {VIEWS[v].map((g) => (
                <div key={g.key} className="qgroup">
                  <h3>{groupName(g.key)} <span>{g.ids.length}</span></h3>
                  <div className="qgrid">
                    {g.ids.map((id) => {
                      const r = ROWS.find((r) => r.id === id)!
                      return (
                        <label key={id} className="qdot" data-result={r.state} title={r.question}>
                          <input
                            type="radio"
                            name={`question-${v}`}
                            checked={n === r.n}
                            aria-label={`Question ${r.n}, ${STATE[r.state].toLowerCase()}: ${r.question}`}
                            onChange={() => {
                              setN(r.n)
                              if (!window.matchMedia('(min-width: 64rem)').matches) requestAnimationFrame(() => detail.current!.scrollIntoView({ block: 'nearest' }))
                            }}
                          />
                          <span className="qmark" aria-hidden>{r.n}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </fieldset>
          ))}
        </div>
        <ul className="legend">
          {(['correct', 'partial', 'refused'] as const).map((state) => <li key={state} data-result={state}><span className="qmark" aria-hidden />{STATE[state]}, {countOf(state)}</li>)}
        </ul>
      </div>
      <div ref={detail} className="qdetail" role="region" aria-labelledby="detail-title" data-result={row.state} data-testid="question-detail">
        <div className="qdetail-head">
          <h3 id="detail-title">Question {row.n}</h3>
          <p className="qdetail-state"><span className="qmark" aria-hidden />{STATE[row.state]}</p>
        </div>
        <p className="qa-q" dir="auto" lang={lang}>{row.question}</p>
        <RecordedAnswer text={row.answer} lang={lang} plain />
        {row.state === 'refused' ? (
          <p className="qdetail-facts">Not in the documents, as expected.</p>
        ) : (
          <>
            <p className="qdetail-facts">
              <b>{row.factsFound} of {row.factsTotal} expected {row.factsTotal === 1 ? 'fact' : 'facts'} found</b>
              {!!row.missing?.length && <><br />Missing: <span lang={lang}>{row.missing.join(', ')}</span></>}
            </p>
            <p>Expected page: {docById(row.doc)!.title}, page {row.page}</p>
          </>
        )}
        <p className="qdetail-foot">
          {row.doc && <Link to={`/documents/${row.doc}?page=${row.page}`} className="link">Read the expected page</Link>}
          <span className="meta">Answered in {seconds(row.latency)}</span>
        </p>
      </div>
      <details className="as-table">
        <summary>Show as a table</summary>
        <table className="table results-table">
          <caption className="sr-only">Results for each of the {ROWS.length} questions</caption>
          <thead><tr><th scope="col">No.</th><th scope="col" className="max-sm:hidden">Language</th><th scope="col">Question</th><th scope="col" className="max-sm:hidden">Page cited</th><th scope="col">Facts</th><th scope="col">Time</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.id}>
                <td>{r.n}</td>
                <td className="max-sm:hidden">{LANG[r.lang].label}</td>
                <th scope="row" lang={LANG[r.lang].tag}>{r.question}</th>
                <td className="max-sm:hidden">{r.state === 'refused' ? 'Refused' : 'Yes'}</td>
                <td>{r.state === 'refused' ? 'None expected' : `${r.factsFound}/${r.factsTotal}`}</td>
                <td>{seconds(r.latency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

const Bar = ({ part }: { part: number }) => <span className="bar" aria-hidden><span style={{ '--v': part } as CSSProperties} /></span>
const SCALE = 1.5 // seconds

function GroupRows({ groups }: { groups: Group[] }) {
  return (
    <tbody>
      {groups.map((g) => (
        <tr key={g.key}>
          <th scope="row">{groupName(g.key)}</th>
          <td data-label="Questions">{g.ids.length}{g.answerable > 0 && g.refused > 0 && <span className="meta"> {g.answerable} answerable, {g.refused} not</span>}</td>
          {g.answerable ? (
            <>
              <td data-label="Page cited">{g.pageCited}/{g.answerable}</td>
              <td data-label="Facts found">{g.factsFound}/{g.factsTotal}<Bar part={g.factsFound / g.factsTotal} /></td>
            </>
          ) : (
            <td data-label="Result" colSpan={2}>{g.refused} of {g.ids.length} refused</td>
          )}
          <td data-label="Average time">{seconds(g.latency, 2)}<Bar part={g.latency / SCALE} /></td>
        </tr>
      ))}
    </tbody>
  )
}

const { q25, q15, q29 } = examples
const before = data.versions['v1.0']
const after = data.versions['v1.1']

export default function Evaluation() {
  return (
    <div className="page evaluation">
      <section className="ev-top" aria-labelledby="ev-title">
        <div className="page-head">
          <h1 id="ev-title">{s.questions} questions, checked one by one</h1>
          <p>Run on {RUN_DATE} on {DOCS.length} fictional documents. {s.answerable} questions have an answer in them and {s.unanswerable} don’t.</p>
          <DemoLabel />
        </div>
        <Ledger
          rows={[
            { value: `${s.pageCited}/${s.answerable}`, label: 'answers cite the correct page', note: [percent(s.pageCited / s.answerable)] },
            { value: `${s.factsFound}/${s.factsTotal}`, label: 'expected facts found in the answers', note: [percent(s.factsFound / s.factsTotal), 'Target: at least 90 %'] },
            { value: `${s.refused}/${s.unanswerable}`, label: 'unanswerable questions refused', note: ['Target: 5 of 5'] },
            { value: `${s.wronglyRefused}/${s.answerable}`, label: 'answerable questions wrongly refused', note: ['Target: 0'] },
            { value: seconds(s.latency, 2), label: 'average answer time in this run', note: ['Target: under 4 s'] },
          ]}
        />
      </section>

      <Questions />

      <section aria-labelledby="groups-title">
        <h2 id="groups-title">By language and by document</h2>
        <table className="table group-table">
          <caption className="sr-only">Results by language and by document</caption>
          <thead><tr>{['Group', 'Questions', 'Page cited', 'Facts found', 'Average time'].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <GroupRows groups={data.groups.language} />
          <GroupRows groups={data.groups.document} />
        </table>
        <p className="meta">Time bars run from 0 to {SCALE} s. Small groups, so read the counts. Derja has 3 questions.</p>
      </section>

      <section aria-labelledby="examples-title">
        <h2 id="examples-title">Three examples</h2>
        <div className="examples">
          {[q25, q15, q29].map((e) => (
            <article key={e.id} className="example">
              <p className="meta">{LANG[e.lang].label}</p>
              <h3 dir="auto" lang={LANG[e.lang].tag}>{e.question}</h3>
              <RecordedAnswer text={e.answer} lang={LANG[e.lang].tag} />
              {e === q29 && <p className="meta">Quoted as recorded, spelling included.</p>}
              <div className="page-fragment">
                <div className="fragment-head"><b>{e.source.doc_title}</b></div>
                <p className="fragment-meta">Page {e.source.page}, {e.source.section.split(' › ').pop()}</p>
                <Passage n={e.source.id} lang={docById(e.source.doc_id)!.lang}>{e.source.snippet}</Passage>
              </div>
              <PassageLink source={e.source} className="link">Open the passage</PassageLink>
            </article>
          ))}
        </div>
      </section>

      <section className="two-col" aria-labelledby="limits-title">
        <h2 id="limits-title">What is not perfect</h2>
        <div>
          <ul className="plain-list">
            <li>Question 12 found the right page and the 6 days, but left out the 31 March deadline.</li>
            <li>The correct page was ranked first for {s.rankedFirst} of {s.answerable} answerable questions.</li>
            <li>{percent(s.citationPrecision)} of citations came from the expected document.</li>
          </ul>
          <p>Version 1.1 moved to lighter models to fit a 512 MB server. It answers faster, and ranks the right page first less often.</p>
          <table className="table versions-table">
            <caption className="sr-only">Version 1.0 compared with 1.1</caption>
            <thead><tr><th scope="col">Measure</th><th scope="col">v1.0</th><th scope="col">v1.1</th></tr></thead>
            <tbody>
              <tr><th scope="row">Average answer time</th><td>{seconds(before.latency, 2)}</td><td>{seconds(after.latency, 2)}</td></tr>
              <tr><th scope="row">Correct page ranked first</th><td>{percent(before.rankedFirst)}</td><td>{percent(after.rankedFirst)}</td></tr>
              <tr><th scope="row">Expected facts found</th><td>{percent(before.facts)}</td><td>{percent(after.facts)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="two-col" aria-labelledby="method-title">
        <h2 id="method-title">How it was measured</h2>
        <div>
          <p>The 35 test questions were written by Aziz during development, with an AI coding assistant, from the demo documents, before tuning.</p>
          <p>Questions and expected answers are fixed in a file. Each question runs through the same pipeline as the live demo, with stored answers switched off.</p>
          <p>Facts are checked by automatic text matching, ignoring capitals, accents and number separators.</p>
          <p>Models: gemini-3.5-flash-lite for answers, gemini-embedding-001 for search.</p>
          <p>This is one run on a small set of fictional documents, not an independent benchmark. The live demo runs on a free server, and a first answer can take several seconds.</p>
          <div className="actions">
            <External href={`${REPO}questions.jsonl`}>Questions file</External>
            <External href={`${REPO}report.md`}>Full report</External>
            <External href={`${REPO}run_eval.py`}>Test script</External>
          </div>
        </div>
      </section>
      <div className="actions page-cta"><Link to="/demo" className="btn btn-primary btn-lg">Try the live demo</Link></div>
    </div>
  )
}
