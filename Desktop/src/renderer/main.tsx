import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import './index.css'

function Bootstrap() {
  if (!window.api) {
    return (
      <div style={{ padding: 24, color: '#1a2744', fontFamily: 'system-ui, sans-serif' }}>
        <h2 style={{ marginBottom: 12 }}>预加载失败</h2>
        <p style={{ color: '#6b7589' }}>无法连接 Electron 接口，请完全退出后重新启动应用。</p>
      </div>
    )
  }

  return (
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Bootstrap />
  </React.StrictMode>
)
