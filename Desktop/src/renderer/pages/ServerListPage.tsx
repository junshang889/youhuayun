import { useState } from 'react'
import type { ProxyState } from '@shared/types/panel'
import type { VpnStatus } from '@shared/types/electron-api'
import { DelayBadge } from '../components/DelayBadge'
import { ConnectionHistory, type ConnectionLogEntry } from '../components/ConnectionHistory'
import { NexusLayout, WidgetHeader } from '../components/NexusLayout'
import { SpeedChart } from '../components/SpeedChart'
import { WorldMap } from '../components/WorldMap'
import { regionFromNode } from '../utils/region'

interface ServerListPageProps {
  sessionLoggedIn: boolean
  status: VpnStatus
  proxyState: ProxyState
  busy: boolean
  speedSamples: number[]
  connectionLog: ConnectionLogEntry[]
  selectedNode?: string
  onRefresh: () => Promise<void>
  onSelectNode: (name: string) => Promise<void>
  onSetGroup: (name: string) => Promise<void>
  onDelayTest: () => Promise<void>
  onDelayTestNode: (name: string) => Promise<void>
}

export function ServerListPage({
  sessionLoggedIn,
  status,
  proxyState,
  busy,
  speedSamples,
  connectionLog,
  selectedNode,
  onRefresh,
  onSelectNode,
  onSetGroup,
  onDelayTest,
  onDelayTestNode
}: ServerListPageProps) {
  const [localTesting, setLocalTesting] = useState(false)
  const delayTest = proxyState.delayTest
  const testing = localTesting || delayTest?.running === true
  const testingNodes = new Set(delayTest?.testingNodes ?? [])
  const progress =
    delayTest && delayTest.total > 0
      ? Math.round((delayTest.done / delayTest.total) * 100)
      : 0

  const handleDelayTest = async () => {
    setLocalTesting(true)
    try {
      await onDelayTest()
    } finally {
      setLocalTesting(false)
    }
  }

  const handleNodeDelayTest = async (name: string) => {
    if (!status.running || testing) return
    setLocalTesting(true)
    try {
      await onDelayTestNode(name)
    } finally {
      setLocalTesting(false)
    }
  }

  if (!sessionLoggedIn) {
    return (
      <div className="nexus-empty">
        <p>请先在「设置」页登录面板</p>
      </div>
    )
  }

  return (
    <NexusLayout
      topLeft={
        <>
          <WidgetHeader title="全球节点" />
          <WorldMap selectedNode={selectedNode} nodes={proxyState.nodes} />
        </>
      }
      topRight={
        <>
          <WidgetHeader
            title="节点列表"
            action={
              <div className="widget-actions">
                <button type="button" className="chip-btn" disabled={busy || testing} onClick={() => void onRefresh()}>
                  更新
                </button>
                <button
                  type="button"
                  className="chip-btn chip-accent"
                  disabled={!status.running || testing || busy}
                  onClick={() => void handleDelayTest()}
                >
                  {testing ? `${delayTest?.done ?? 0}/${delayTest?.total ?? 0}` : '测速'}
                </button>
              </div>
            }
          />
          {testing && delayTest && (
            <div className="delay-progress">
              <div className="delay-progress-bar" style={{ width: `${progress}%` }} />
            </div>
          )}
          {proxyState.groups.length > 1 && (
            <div className="group-tabs compact">
              {proxyState.groups.map((g) => (
                <button
                  key={g.name}
                  type="button"
                  className={`group-tab ${g.name === proxyState.activeGroup ? 'active' : ''}`}
                  disabled={testing}
                  onClick={() => void onSetGroup(g.name)}
                >
                  {g.name}
                </button>
              ))}
            </div>
          )}
          <ul className="country-list">
            {proxyState.nodes.length === 0 ? (
              <li className="widget-empty">暂无节点，请更新订阅</li>
            ) : (
              proxyState.nodes.map((n) => {
                const region = regionFromNode(n.name)
                const isSelected = n.selected || n.name === selectedNode
                return (
                  <li key={n.name}>
                    <button
                      type="button"
                      className={`country-row ${isSelected ? 'selected' : ''}`}
                      disabled={testing && testingNodes.has(n.name)}
                      onClick={() => void onSelectNode(n.name)}
                    >
                      <span className="country-flag">{region.flag}</span>
                      <span className="country-code">{region.code}</span>
                      <span className="country-name">{n.name}</span>
                      <span className="country-meta">
                        <DelayBadge
                          delay={n.delay}
                          testing={testingNodes.has(n.name)}
                          showTestButton={status.running}
                          onTest={() => void handleNodeDelayTest(n.name)}
                        />
                        {isSelected && status.running && <span className="country-check">✓</span>}
                      </span>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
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