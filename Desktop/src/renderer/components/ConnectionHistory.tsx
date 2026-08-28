import { regionFromNode } from '../utils/region'

export interface ConnectionLogEntry {
  id: string
  node: string
  time: Date
  success: boolean
}

interface ConnectionHistoryProps {
  entries: ConnectionLogEntry[]
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString('zh-CN', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function ConnectionHistory({ entries }: ConnectionHistoryProps) {
  if (entries.length === 0) {
    return <p className="widget-empty">暂无连接记录</p>
  }

  return (
    <ul className="conn-list">
      {entries.slice(0, 6).map((e) => {
        const region = regionFromNode(e.node)
        return (
          <li key={e.id} className="conn-item">
            <span className="conn-flag">{region.flag}</span>
            <span className="conn-region">{region.code}</span>
            <span className="conn-node">{e.node}</span>
            <span className="conn-time">
              <span className={`conn-dot ${e.success ? 'ok' : 'fail'}`} />
              {formatTime(e.time)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
