import { Component, type ReactNode } from 'react'

/** Keeps a PDF-viewer failure inside the panel instead of blanking the whole app. */
export class ViewerBoundary extends Component<{ children: ReactNode; url: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(prev: { url: string }) {
    if (prev.url !== this.props.url && this.state.failed) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        The document viewer hit a problem.{' '}
        <a href={this.props.url} target="_blank" rel="noreferrer" className="font-medium text-indigo-600 underline dark:text-indigo-300">
          Open the PDF in a new tab
        </a>
      </p>
    )
  }
}
