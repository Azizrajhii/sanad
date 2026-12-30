import { Link } from 'react-router'
import { DOCS } from '../data/documents'

export default function UnknownDocument() {
  return (
    <div className="page message-page">
      <h1>This document isn’t in the library</h1>
      <p>The demo has four documents. Choose one of them.</p>
      <ul>{DOCS.map((d) => <li key={d.id}><Link to={`/documents/${d.id}`} className="link">{d.title}</Link></li>)}</ul>
    </div>
  )
}
