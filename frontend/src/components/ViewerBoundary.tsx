import { Component, type ReactNode } from 'react'
import { ViewerProblem } from './ViewerHead'

/** Keeps a PDF-viewer failure inside the pane instead of blanking the whole page. */
export class ViewerBoundary extends Component<{ children: ReactNode; url: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(prev: { url: string }) {
    if (prev.url !== this.props.url && this.state.failed) this.setState({ failed: false })
  }

  render() {
    return this.state.failed ? <ViewerProblem url={this.props.url} text="The viewer hit a problem." onRetry={() => this.setState({ failed: false })} /> : this.props.children
  }
}
