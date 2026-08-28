import { useEffect, useState } from 'react'
import type { PanelSession } from '@shared/types/panel'
import type { UserInfo } from '@shared/types/commerce'
import type { AppSettings, ProxyPorts } from '@shared/types/electron-api'
import { LogViewerModal } from '../components/LogViewerModal'
import { ShopPage } from '../ShopPage'
import {
  buildProxyShellCommand,
  getProxyShellOptions,
  proxyShellCopyLabel,
  type ProxyShellType
} from '../utils/proxy-shell'

interface ProfilePageProps {
  session: PanelSession
  userInfo: UserInfo | null
  busy: boolean
  onLogout: () => void
  onRefreshSubscribe: () => Promise<void>
  onSessionUpdate: (s: PanelSession) => void
  initialTab?: 'account' | 'shop'
  onGoShop?: () => void
  onBackToAccount?: () => void
}

function formatDateTime(ts?: number): string {
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function SettingToggle({
  label,
  hint,
  checked,
  disabled,
  onChange
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="profile-setting-card">
      <div className="profile-setting-text">
        <p className="profile-setting-label">{label}</p>
        {hint && <p className="profile-setting-hint">{hint}</p>}
      </div>
      <div className="profile-setting-control">
        <span className="profile-toggle-state">{checked ? '开' : '关'}</span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          className={`tun-switch ${checked ? 'on' : ''}`}
          disabled={disabled}
          onClick={() => onChange(!checked)}
        >
          <span className="tun-switch-thumb" />
        </button>
      </div>
    </div>
  )
}

function SettingValue({ label, value, action }: { label: string; value: string; action?: React.ReactNode }) {
  return (
    <div className="profile-setting-card">
      <p className="profile-setting-label">{label}</p>
      {action ?? <p className="profile-setting-value">{value}</p>}
    </div>
  )
}

export function ProfilePage({
  session,
  userInfo,
  busy,
  onLogout,
  onRefreshSubscribe,
  onSessionUpdate,
  initialTab = 'account',
  onGoShop,
  onBackToAccount
}: ProfilePageProps) {
  const [settings, setSettings] = useState<AppSettings>({ autoLaunch: false, keepProxy: false })
  const [ports, setPorts] = useState<ProxyPorts>({ httpPort: 7990, socksPort: 7990 })
  const [logOpen, setLogOpen] = useState(false)
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [copyHint, setCopyHint] = useState('')
  const [platform] = useState(() => window.api.app.getPlatform())
  const proxyShellOptions = getProxyShellOptions(platform)

  useEffect(() => {
    window.api.app.getSettings().then(setSettings).catch(() => {})
    window.api.app.getProxyPorts().then(setPorts).catch(() => {})
  }, [session.subscribe?.subscribe_url])

  const balance =
    userInfo?.balance != null ? `¥ ${(userInfo.balance / 100).toFixed(2)}` : '¥ 0.00'
  const planName = session.subscribe?.plan?.name ?? 'Free'
  const planLevel = session.subscribe?.plan_id ?? 0
  const expiredLabel = formatDateTime(session.subscribe?.expired_at)
  const email = session.email ?? userInfo?.email ?? '—'

  const updateAutoLaunch = async (enabled: boolean) => {
    setSettingsBusy(true)
    try {
      const next = await window.api.app.setAutoLaunch(enabled)
      setSettings(next)
    } finally {
      setSettingsBusy(false)
    }
  }

  const updateKeepProxy = async (enabled: boolean) => {
    setSettingsBusy(true)
    try {
      const next = await window.api.app.setKeepProxy(enabled)
      setSettings(next)
    } finally {
      setSettingsBusy(false)
    }
  }

  const copyProxy = async (type: ProxyShellType) => {
    try {
      await navigator.clipboard.writeText(buildProxyShellCommand(type, ports))
      setCopyHint(proxyShellCopyLabel(type))
    } catch {
      setCopyHint('复制失败')
    }
    window.setTimeout(() => setCopyHint(''), 2000)
  }

  if (initialTab === 'shop') {
    return (
      <div className="profile-page">
        <header className="page-topbar profile-shop-topbar">
          {onBackToAccount && (
            <button type="button" className="profile-back-btn" onClick={onBackToAccount}>
              ← 返回
            </button>
          )}
          <h1 className="page-title">购买套餐</h1>
        </header>
        <div className="profile-shop-wrap">
          <ShopPage session={session} busy={busy} embedded onSessionUpdate={onSessionUpdate} />
        </div>
      </div>
    )
  }

  return (
    <div className="profile-page">
      <header className="page-topbar">
        <h1 className="page-title">个人中心</h1>
      </header>

      <div className="profile-content">
        <section className="profile-user-card">
          <div className="profile-user-main">
            <div className="profile-avatar" aria-hidden>
              {email.charAt(0).toUpperCase()}
            </div>
            <div className="profile-user-info">
              <p className="profile-email">{email}</p>
              <p className="profile-plan">
                {planName} LEVEL.{planLevel}
              </p>
              <p className="profile-expire">{expiredLabel}</p>
            </div>
          </div>
          <button type="button" className="profile-logout" onClick={onLogout}>
            退出登录
          </button>
        </section>

        <div className="profile-grid">
          <p className="profile-section-title">应用设置</p>
          <SettingValue label="http(s)端口" value={String(ports.httpPort)} />
          <SettingValue label="socks端口" value={String(ports.socksPort)} />
          <SettingValue label="账户余额" value={balance} />
          <SettingToggle
            label="开机自启"
            hint="登录系统后自动启动客户端"
            checked={settings.autoLaunch}
            disabled={settingsBusy}
            onChange={(v) => void updateAutoLaunch(v)}
          />
          <SettingValue
            label="Log查看"
            value=""
            action={
              <button type="button" className="profile-link-btn" onClick={() => setLogOpen(true)}>
                点击查看
              </button>
            }
          />
          <SettingToggle
            label="保持代理"
            hint="断开后保留系统代理"
            checked={settings.keepProxy}
            disabled={settingsBusy}
            onChange={(v) => void updateKeepProxy(v)}
          />
          <SettingValue
            label="复制代理"
            value=""
            action={
              <div className="profile-copy-actions">
                {proxyShellOptions.map((option, index) => (
                  <span key={option.type} className="profile-copy-option">
                    {index > 0 && <span className="profile-copy-divider">|</span>}
                    <button
                      type="button"
                      className="profile-link-btn"
                      onClick={() => void copyProxy(option.type)}
                    >
                      {option.label}
                    </button>
                  </span>
                ))}
              </div>
            }
          />
        </div>

        {copyHint && <p className="profile-copy-hint">{copyHint}</p>}

        <div className="profile-extra-actions">
          {onGoShop && (
            <button type="button" className="chip-btn chip-accent" onClick={onGoShop}>
              购买套餐
            </button>
          )}
          <button
            type="button"
            className="chip-btn chip-accent"
            disabled={busy}
            onClick={() => void onRefreshSubscribe()}
          >
            刷新订阅
          </button>
        </div>
      </div>

      <LogViewerModal open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  )
}
