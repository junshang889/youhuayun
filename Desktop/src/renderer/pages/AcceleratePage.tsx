import { useState } from 'react'
import type { ProxyState } from '@shared/types/panel'
import type { TrafficSnapshot, TunStatus, VpnStatus } from '@shared/types/electron-api'
import { NodeSelector } from '../components/NodeSelector'
import { formatSpeedCompact } from '../utils/format'
import type { AppPlatform } from '@shared/utils/platform-labels'
import { tunAdminNotReadyLabel } from '@shared/utils/platform-labels'

function tunStatusLabel(status: TunStatus, connected: boolean, platform: AppPlatform): string | null {
  if (!status.enabled) return null
  if (status.active && connected) return '虚拟网卡已生效'
  if (status.active) return '组件已就绪，连接后生效'
  if (status.adminReady) return '组件已就绪，请重新开启 TUN'
  return tunAdminNotReadyLabel(platform)
}

function tunStatusClass(status: TunStatus, connected: boolean): string {
  if (status.active && connected) return 'tun-status ok'
  if (status.active || status.adminReady) return 'tun-status ready'
  return 'tun-status warn'
}

export type ProxyMode = 'rule' | 'global'

interface AcceleratePageProps {
  platform: AppPlatform
  status: VpnStatus
  proxyState: ProxyState
  traffic: TrafficSnapshot
  proxyMode: ProxyMode
  tunEnabled: boolean
  tunStatus: TunStatus
  busy: boolean
  connectError: string
  sessionLoggedIn: boolean
  selectedNode?: string
  canConnect: boolean
  subscribeSyncing?: boolean
  onProxyModeChange: (mode: ProxyMode) => void
  onTunModeChange: (enabled: boolean) => void
  onSelectNode: (name: string) => void
  onDelayTest: () => void
  onConnect: () => void
  switchHint?: string
}

export function AcceleratePage({
  platform,
  status,
  proxyState,
  traffic,
  proxyMode,
  tunEnabled,
  tunStatus,
  busy,
  connectError,
  sessionLoggedIn,
  selectedNode,
  canConnect,
  subscribeSyncing = false,
  onProxyModeChange,
  onTunModeChange,
  onSelectNode,
  onDelayTest,
  onConnect,
  switchHint
}: AcceleratePageProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [testing, setTesting] = useState(false)
  const [modeHelpOpen, setModeHelpOpen] = useState(false)

  const handleDelayTest = async () => {
    setTesting(true)
    try {
      await onDelayTest()
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="accelerate-page">
      <header className="page-topbar">
        <h1 className="page-title">加速</h1>
        <div className="speed-pills">
          <span className="speed-pill">↑ {formatSpeedCompact(traffic.up)}</span>
          <span className="speed-pill">↓ {formatSpeedCompact(traffic.down)}</span>
        </div>
      </header>

      <div className="accelerate-body">
        <div className="mode-switch-row">
          <div className="mode-switch">
            <button
              type="button"
              className={`mode-btn ${proxyMode === 'rule' ? 'active' : ''}`}
              onClick={() => onProxyModeChange('rule')}
            >
              智能代理
            </button>
            <button
              type="button"
              className={`mode-btn ${proxyMode === 'global' ? 'active' : ''}`}
              onClick={() => onProxyModeChange('global')}
            >
              全局代理
            </button>
          </div>
          <button
            type="button"
            className="mode-help"
            aria-label="代理模式说明"
            onClick={() => setModeHelpOpen(true)}
          >
            ?
          </button>
        </div>

        {modeHelpOpen && (
          <div className="modal-backdrop" onClick={() => setModeHelpOpen(false)}>
            <div className="modal card mode-help-modal" onClick={(e) => e.stopPropagation()}>
              <h3 className="modal-title">代理模式说明</h3>
              <div className="mode-help-content">
                <section className="mode-help-item">
                  <h4>智能代理</h4>
                  <p>
                    按订阅分流规则处理流量：国内与局域网地址通常直连，其余走所选节点。日常使用推荐此模式。
                  </p>
                </section>
                <section className="mode-help-item">
                  <h4>全局代理</h4>
                  <p>
                    所有流量均走所选节点（GLOBAL 组）。适合需要全部流量经代理的场景，部分国内站点可能变慢。
                  </p>
                </section>
                <p className="mode-help-tip">切换模式后，若已连接建议重新连接以使配置生效。</p>
              </div>
              <button type="button" className="primary-btn" onClick={() => setModeHelpOpen(false)}>
                我知道了
              </button>
            </div>
          </div>
        )}

        <div className="tun-row">
          <div className="tun-info">
            <div className="tun-title-row">
              <span className="tun-label">TUN 模式</span>
              <span className="tun-warn-tag">非必要勿开</span>
            </div>
            {tunStatusLabel(tunStatus, status.running, platform) && (
              <span className={tunStatusClass(tunStatus, status.running)}>
                {tunStatusLabel(tunStatus, status.running, platform)}
              </span>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={tunEnabled}
            className={`tun-switch ${tunEnabled ? 'on' : ''}`}
            onClick={() => onTunModeChange(!tunEnabled)}
          >
            <span className="tun-switch-thumb" />
          </button>
        </div>

        {!sessionLoggedIn ? (
          <div className="login-hint-card">
            <p>请前往「个人中心」登录面板账号</p>
          </div>
        ) : (
          <>
            {subscribeSyncing && (
              <p className="hint subscribe-sync-hint">正在后台同步订阅与节点…</p>
            )}
            <NodeSelector
              nodes={proxyState.nodes}
              selectedName={selectedNode}
              open={dropdownOpen}
              onOpenChange={setDropdownOpen}
              onSelect={onSelectNode}
              onDelayTest={() => void handleDelayTest()}
              delayTesting={testing || proxyState.delayTest?.running === true}
              canTest={canConnect}
            />
          </>
        )}

        {connectError && <p className="connect-error">{connectError}</p>}
        {switchHint && !connectError && <p className="switch-hint">{switchHint}</p>}

        <button
          type="button"
          className={`connect-main-btn ${status.running ? 'connected' : ''}`}
          disabled={busy || !canConnect}
          onClick={onConnect}
        >
          {busy ? '处理中…' : status.running ? '断开连接' : '启动连接'}
        </button>
      </div>
    </div>
  )
}
