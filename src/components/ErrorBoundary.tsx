// Catches a part of the page that fails to draw, so one failure (a chunk that didn't load, a structure that threw)
// shows a message in its place instead of blanking the whole app.

import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback(error: Error): ReactNode
}

interface State {
  error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children
  }
}
