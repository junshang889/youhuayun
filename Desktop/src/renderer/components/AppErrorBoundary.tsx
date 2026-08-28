import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[renderer]', error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, color: '#1a2744', fontFamily: 'system-ui, sans-serif' }}>
          <h2 style={{ marginBottom: 12 }}>界面加载失败</h2>
          <p style={{ marginBottom: 8, color: '#6b7589' }}>{this.state.error.message}</p>
          <button
            type="button"
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: '#3d7eff',
              color: '#fff',
              cursor: 'pointer'
            }}
            onClick={() => this.setState({ error: null })}
          >
            重试
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
