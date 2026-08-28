import type { PanelSession, ProxyState, TrafficQuota } from '@shared/types/panel'
import type { TrafficSnapshot, VpnStatus } from '@shared/types/electron-api'
import { ConnectionHistory, type ConnectionLogEntry } from '../components/ConnectionHistory'
import { NexusLayout, WidgetHeader } from '../components/NexusLayout'
import { SpeedChart } from '../components/SpeedChart'
import { WorldMap } from '../components/WorldMap'
import { toDisplayDelay } from '../utils/delay'
import { regionFromNode } from '../utils/region'

interface DashboardPageProps {
  session: PanelSession
  status: VpnStatus
  proxyState: ProxyState
  quota: TrafficQuota | null
  traffic: TrafficSnapshot
  speedSamples: number[]
  connectionLog: ConnectionLogEntry[]
  selectedNode?: string
  minDelay: number
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}

export function DashboardPage({
  session,
  status,
  proxyState,
  quota,
  traffic,
  speedSamples,
  connectionLog,
  selectedNode,
  minDelay
}: DashboardPageProps) {
  const region = selectedNode ? regionFromNode(selectedNode) : null

  return (
    <NexusLayout
      topLeft={
        <>
          <WidgetHeader title="连接概览" />
          <div className="dash-stats">
            <div className="stat-block">
              <span className="stat-label">状态</span>
              <span className={`stat-value ${status.running ? 'text-green' : ''}`}>
                {status.running ? 'CONNECTED' : 'OFFLINE'}
              </span>
            </div>
            <div className="stat-block">
              <span className="stat-label">延迟</span>
              <span className="stat-value">
                {minDelay < 99999 ? `${toDisplayDelay(minDelay)} ms` : '—'}
              </span>
            </div>
            <div className="stat-block">
              <span className="stat-label">下载</span>
              <span className="stat-value">{formatBytes(traffic.down)}/s</span>
            </div>
            <div className="stat-block">
              <span className="stat-label">上传</span>
              <span className="stat-value">{formatBytes(traffic.up)}/s</span>
            </div>
          </div>
          {quota && (
            <div className="quota-block">
              <div className="quota-head">
                <span>流量用量</span>
                <span>
                  {quota.usedLabel} / {quota.totalLabel} GB
                </span>
              </div>
              <div className="progress">
                <div className="progress-bar" style={{ width: `${quota.percent}%` }} />
              </div>
            </div>
          )}
          <WorldMap selectedNode={selectedNode} nodes={proxyState.nodes} />
        </>
      }
      topRight={
        <>
          <WidgetHeader title="当前线路" />
          {!session.isLoggedIn ? (
            <p className="widget-empty">未登录</p>
          ) : selectedNode && region ? (
            <div className="current-node-card">
              <span className="current-flag">{region.flag}</span>
              <div>
                <p className="current-code">{region.code}</p>
                <p className="current-name">{selectedNode}</p>
                <p className="current-hint">{status.message}</p>
              </div>
            </div>
          ) : (
            <p className="widget-empty">请选择节点</p>
          )}
          {session.subscribe?.plan?.name && (
            <div className="plan-badge">
              <span className="stat-label">套餐</span>
              <span>{session.subscribe.plan.name}</span>
            </div>
          )}
          {session.subscribe?.expired_at && (
            <div className="plan-badge">
              <span className="stat-label">到期</span>
              <span>{new Date(session.subscribe.expired_at * 1000).toLocaleDateString('zh-CN')}</span>
            </div>
          )}
        </>
      }
      bottomLeft={
        <>
          <WidgetHeader title="连接记录" />
          <ConnectionHistory entries={connectionLog} />
        </>
      }
      bottomRight={
        <>
          <WidgetHeader title="实时网速" action={<span className="chip-label">Graph</span>} />
          <SpeedChart samples={speedSamples} running={status.running} />
        </>
      }
    />
  )
}
