import { Link } from 'react-router'

export default function NotFound() {
  return (
    <div className="page message-page">
      <h1>This page doesn’t exist</h1>
      <p>The address may be wrong, or the page has moved.</p>
      <div className="actions">
        <Link to="/demo" className="btn btn-primary">Try the live demo</Link>
        <Link to="/" className="link">Go to the home page</Link>
      </div>
    </div>
  )
}
