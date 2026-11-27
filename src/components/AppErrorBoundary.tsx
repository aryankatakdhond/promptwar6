import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error): void {
    console.error('A page failed to render:', error.message)
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="view-error" role="alert">
          <h1>This view could not be displayed.</h1>
          <p>Your saved preferences and trip records are unchanged. Reload BreatheWise to try again.</p>
          <button className="primary-button" onClick={() => window.location.reload()}>Reload BreatheWise</button>
        </section>
      )
    }

    return this.props.children
  }
}
