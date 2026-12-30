import { Link } from 'react-router'
import { askLink, cover, DOCS } from '../data/documents'
import { summary } from '../data/proof'
import { DemoLabel } from '../components/Brand'

export default function Documents() {
  return (
    <div className="page library">
      <header className="page-head">
        <h1>The four documents Sanad reads</h1>
        <p>{summary.pages} pages of internal rules, contract terms, customer answers and onboarding, in French and English.</p>
        <DemoLabel />
        <Link to="/how-it-works" className="link">How a PDF becomes searchable</Link>
      </header>
      <div className="doc-grid">
        {DOCS.map((d) => (
          <article key={d.id} className="doc-card">
            <Link to={`/documents/${d.id}`} className="doc-cover" tabIndex={-1} aria-hidden>
              <img src={cover(d.id)} alt={`First page of ${d.title}`} width="480" height="679" />
            </Link>
            <div className="doc-title">
              <h2><Link to={`/documents/${d.id}`} lang={d.lang}>{d.title}</Link></h2>
              <p className="meta">{d.langLabel}, {d.pages} pages</p>
            </div>
            <div className="doc-about">
              <p>{d.description}</p>
              <h3>You can ask</h3>
              <ul>{d.questions.map(({ q, lang }) => <li key={q}><Link to={askLink(d.id, q)} className="link" lang={lang}>{q}</Link></li>)}</ul>
              <Link to={`/documents/${d.id}`} className="btn" aria-label={`Open the document: ${d.title}`}>Open the document</Link>
            </div>
          </article>
        ))}
      </div>
      <section className="own-pdf" aria-label="Your own PDF">
        <p>Have your own file? Try one PDF, up to 5 MB and 20 pages. Its text is processed by Google’s Gemini API.</p>
        <Link to="/demo?upload=1" className="link">Try your own PDF</Link>
      </section>
    </div>
  )
}
