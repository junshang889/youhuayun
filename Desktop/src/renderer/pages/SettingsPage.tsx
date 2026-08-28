import { useState } from 'react'
import type { PanelSession } from '@shared/types/panel'
import { ShopPage } from '../ShopPage'

type SettingsTab = 'account' | 'shop'

interface SettingsPageProps {
  session: PanelSession
  busy: boolean
  email: string
  password: string
  apiUrl: string
  loginError: string
  onEmailChange: (v: string) => void
  onPasswordChange: (v: string) => void
  onApiUrlChange: (v: string) => void
  onLogin: (e: React.FormEvent) => void
  onLogout: () => void
  onRefreshSubscribe: () => Promise<void>
  onSessionUpdate: (s: PanelSession) => void
  initialTab?: SettingsTab
}

export function SettingsPage({
  session,
  busy,
  email,
  password,
  apiUrl,
  loginError,
  onEmailChange,
  onPasswordChange,
  onApiUrlChange,
  onLogin,
  onLogout,
  onRefreshSubscribe,
  onSessionUpdate,
  initialTab = 'account'
}: SettingsPageProps) {
  const [subTab, setSubTab] = useState<SettingsTab>(initialTab)

  return (
    <div className="settings-page">
      <div className="settings-tabs">
        <button
          type="button"
          className={`settings-tab ${subTab === 'account' ? 'active' : ''}`}
          onClick={() => setSubTab('account')}
        >
          账户
        </button>
        <button
          type="button"
          className={`settings-tab ${subTab === 'shop' ? 'active' : ''}`}
          onClick={() => setSubTab('shop')}
        >
          商城
        </button>
      </div>

      {subTab === 'account' && (
        <div className="settings-panel">
          {session.isLoggedIn ? (
            <div className="settings-card">
              <p className="widget-title">已登录</p>
              <p className="settings-email">{session.email}</p>
              {session.subscribe?.plan?.name && (
                <p className="settings-hint">套餐：{session.subscribe.plan.name}</p>
              )}
              {session.apiBaseUrl && <p className="settings-hint">API：{session.apiBaseUrl}</p>}
              <div className="settings-actions">
                <button type="button" className="chip-btn chip-accent" disabled={busy} onClick={() => void onRefreshSubscribe()}>
                  刷新订阅
                </button>
                <button type="button" className="chip-btn danger" onClick={onLogout}>
                  退出登录
                </button>
              </div>
            </div>
          ) : (
            <div className="settings-card">
              <p className="widget-title">未登录</p>
              <p className="settings-hint">请退出后重新打开登录页</p>
            </div>
          )}
        </div>
      )}

      {subTab === 'shop' && (
        <div className="settings-shop">
          <ShopPage session={session} busy={busy} onSessionUpdate={onSessionUpdate} />
        </div>
      )}
    </div>
  )
}
