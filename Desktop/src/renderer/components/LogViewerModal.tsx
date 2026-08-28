import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppLogEntry } from '@shared/types/electron-api'

interface LogViewerModalProps {
  open: boolean
  onClose: () => void
}

function formatLogTime(dateTime: string): string {
  const d = new Date(dateTime)
  if (Number.isNaN(d.getTime())) return dateTime
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function levelClass(level: string): string {
  const l = level.toLowerCase()
  if (l.includes('error')) return 'log-level-error'
  if (l.includes('warn')) return 'log-level-warn'
  if (l.includes('debug')) return 'log-level-debug'
  return 'log-level-info'
}

export function LogViewerModal({ open, onClose }: LogViewerModalProps) {
  const [logs, setLogs] = useState<AppLogEntry[]>([])
  const [autoScroll, setAutoScroll] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)

  const refreshLogs = useCallback(async () => {
    const rows = await window.api.app.getLogs()
    setLogs(rows)
  }, [])

  useEffect(() => {
    if (!open) return
    void refreshLogs()
    const off = window.api.vpn.onEvent((event) => {
      const row = event as { type?: string }
      if (row.type === 'log') void refreshLogs()
    })
    return off
  }, [open, refreshLogs])

  useEffect(() => {
    if (!open || !autoScroll) return
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logs, open, autoScroll])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="log-modal" onClick={(e) => e.stopPropagation()}>
        <header className="log-modal-header">
          <h2>Log 查看</h2>
          <div className="log-modal-actions">
            <label className="log-autoscroll">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              自动滚动
            </label>
            <button
              type="button"
              className="chip-btn"
              onClick={() => void window.api.app.clearLogs().then(setLogs)}
            >
              清空
            </button>
            <button type="button" className="chip-btn chip-accent" onClick={() => void refreshLogs()}>
              刷新
            </button>
            <button type="button" className="chip-btn" onClick={onClose}>
              关闭
            </button>
          </div>
        </header>
        <div className="log-modal-body" ref={listRef}>
          {logs.length === 0 ? (
            <p className="log-empty">暂无日志，连接 Core 后将在此显示运行日志</p>
          ) : (
            logs.map((log, i) => (
              <div key={`${log.dateTime}-${i}`} className="log-line">
                <span className="log-time">{formatLogTime(log.dateTime)}</span>
                <span className={`log-level ${levelClass(log.level)}`}>{log.level}</span>
                <span className="log-payload">{log.payload}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
