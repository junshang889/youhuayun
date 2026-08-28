import { useCallback, useEffect, useRef, useState } from 'react'
import type { GuestConfig } from '@shared/types/guest-config'
import { EMPTY_GUEST_CONFIG } from '@shared/types/guest-config'
import type { PanelSession, ProxyState, TrafficQuota, UserNotice, PublicAppConfig, UpdateInfo } from '@shared/types/panel'
import type { TrafficSnapshot, TunStatus, VpnStatus } from '@shared/types/electron-api'
import type { UserInfo } from '@shared/types/commerce'
import { IconSidebar, type AppTab } from './components/IconSidebar'
import { AccountPanel } from './components/AccountPanel'
import { NoticePopup } from './components/NoticePopup'
import { BuyTrafficModal } from './components/BuyTrafficModal'
import { SubscribeAlertModal } from './components/SubscribeAlertModal'
import { InviteModal } from './components/InviteModal'
import { SupportModal } from './components/SupportModal'
import { TunInstallDialog } from './components/TunInstallDialog'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { AcceleratePage, type ProxyMode } from './pages/AcceleratePage'
import { ProfilePage } from './pages/ProfilePage'
import './App.css'
import { formatUserErrorMessage } from '@shared/utils/error-message'
import {
  isSubscribeExpired,
  isTrafficExhausted,
  resolveSubscribeAlert,
  subscribeAlertKey
} from '@shared/utils/subscribe-status'

function App() {
  const [tab, setTab] = useState<AppTab>('accelerate')
  const [profileTab, setProfileTab] = useState<'account' | 'shop'>('account')
  const [status, setStatus] = useState<VpnStatus>({
    coreReady: false,
    running: false,
    message: '初始化中…'
  })
  const [session, setSession] = useState<PanelSession>({ isLoggedIn: false })
  const [proxyState, setProxyState] = useState<ProxyState>({
    groups: [],
    activeGroup: '',
    nodes: [],
    source: 'none'
  })
  const [quota, setQuota] = useState<TrafficQuota | null>(null)
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [traffic, setTraffic] = useState<TrafficSnapshot>({ up: 0, down: 0 })
  const [proxyMode, setProxyMode] = useState<ProxyMode>('rule')
  const [tunEnabled, setTunEnabled] = useState(false)
  const [tunStatus, setTunStatus] = useState<TunStatus>({
    enabled: false,
    active: false,
    adminReady: false
  })
  const [loginBusy, setLoginBusy] = useState(false)
  const [connectBusy, setConnectBusy] = useState(false)
  const [subscribeSyncing, setSubscribeSyncing] = useState(false)
  const [authView, setAuthView] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [registerError, setRegisterError] = useState('')
  const [connectError, setConnectError] = useState('')
  const [switchHint, setSwitchHint] = useState('')
  const [noticePopup, setNoticePopup] = useState<UserNotice | null>(null)
  const [noticeEnabled, setNoticeEnabled] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [supportUrl, setSupportUrl] = useState<string | null>(null)
  const [supportLoading, setSupportLoading] = useState(false)
  const [supportError, setSupportError] = useState<string | null>(null)
  const [buyTrafficOpen, setBuyTrafficOpen] = useState(false)
  const [subscribeAlert, setSubscribeAlert] = useState<SubscribeAlertKind | null>(null)
  const [tunInstallOpen, setTunInstallOpen] = useState(false)
  const [tunInstallBusy, setTunInstallBusy] = useState(false)
  const [appConfig, setAppConfig] = useState<PublicAppConfig | null>(null)
  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null)
  const [guestConfig, setGuestConfig] = useState<GuestConfig | null>(null)
  const [bootstrapBusy, setBootstrapBusy] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [platform] = useState(() => window.api.app.getPlatform())
  const switchHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dismissedSubscribeAlertKey = useRef<string | null>(null)

  const closeSubscribeAlert = useCallback(() => {
    const sub = session.subscribe
    const kind = resolveSubscribeAlert(sub)
    if (sub && kind) {
      dismissedSubscribeAlertKey.current = subscribeAlertKey(sub, kind)
    }
    setSubscribeAlert(null)
  }, [session.subscribe])

  const openSubscribeAlert = useCallback((kind: SubscribeAlertKind, force = false) => {
    const sub = session.subscribe
    if (!sub) return
    const key = subscribeAlertKey(sub, kind)
    if (!force && dismissedSubscribeAlertKey.current === key) return
    setSubscribeAlert(kind)
  }, [session.subscribe])

  const evaluateSubscribeAlert = useCallback(() => {
    if (!session.isLoggedIn) {
      dismissedSubscribeAlertKey.current = null
      setSubscribeAlert(null)
      return
    }
    const kind = resolveSubscribeAlert(session.subscribe)
    if (!kind) {
      dismissedSubscribeAlertKey.current = null
      setSubscribeAlert(null)
      return
    }
    const sub = session.subscribe!
    const key = subscribeAlertKey(sub, kind)
    if (dismissedSubscribeAlertKey.current === key) return
    setSubscribeAlert(kind)
  }, [session.isLoggedIn, session.subscribe])

  const showSwitchHint = useCallback((msg: string) => {
    setSwitchHint(msg)
    if (switchHintTimer.current) clearTimeout(switchHintTimer.current)
    switchHintTimer.current = setTimeout(() => setSwitchHint(''), 2500)
  }, [])

  const tryShowPopupNotice = useCallback(async (force = false) => {
    try {
      const enabled = await window.api.panel.isNoticeEnabled()
      setNoticeEnabled(enabled)
      if (!enabled) return
      const notice = await window.api.panel.getPopupNotice(force)
      if (notice) setNoticePopup(notice)
    } catch {
      /* ignore */
    }
  }, [])

  const refreshGuestConfig = useCallback(async () => {
    try {
      const config = await window.api.panel.getGuestConfig()
      setGuestConfig(config)
    } catch {
      setGuestConfig(null)
    }
  }, [])

  const refreshBootstrap = useCallback(async () => {
    try {
      const s = await window.api.panel.getBootstrapStatus()
      setBootstrap(s)
    } catch {
      /* ignore */
    }
  }, [])

  const refreshQuota = useCallback(() => {
    if (session.isLoggedIn) {
      window.api.panel.getTrafficQuota().then(setQuota).catch(() => setQuota(null))
      window.api.panel.getUserInfo().then(setUserInfo).catch(() => setUserInfo(null))
    } else {
      setQuota(null)
      setUserInfo(null)
    }
  }, [session.isLoggedIn])

  /** 后台拉取最新订阅/到期/流量，无需退出登录 */
  const syncAccount = useCallback(async () => {
    if (!session.isLoggedIn) return
    try {
      await window.api.panel.syncAccount()
    } catch {
      /* ignore */
    }
  }, [session.isLoggedIn])

  const refreshTunStatus = useCallback(async () => {
    try {
      const s = await window.api.vpn.getTunStatus()
      setTunStatus(s)
      setTunEnabled(s.enabled)
    } catch {
      /* ignore */
    }
  }, [])

  const refreshProxyState = useCallback(async () => {
    const state = await window.api.panel.getProxyState()
    setProxyState(state)
    return state
  }, [])

  useEffect(() => {
    window.api.vpn.getStatus().then(setStatus)
    window.api.vpn.getProxyMode().then(setProxyMode).catch(() => {})
    void refreshTunStatus()
    window.api.panel.isNoticeEnabled().then(setNoticeEnabled).catch(() => {})
    window.api.panel.getSession().then((s) => {
      setSession(s)
    })
    void refreshBootstrap()
    void refreshGuestConfig()
    window.api.panel.getAppConfig().then(setAppConfig).catch(() => {})
    void refreshProxyState()
    const offVpn = window.api.vpn.onStatus(setStatus)
    const offPanel = window.api.panel.onSession((s) => {
      setSession(s)
      refreshQuota()
      void refreshBootstrap()
    })
    const offProxyState = window.api.panel.onProxyState(setProxyState)
    const offBackend = window.api.app.onBackendReady((payload) => {
      setStatus(payload.vpnStatus)
      setSession(payload.session)
      setProxyState(payload.proxyState)
      refreshQuota()
      if (payload.session.isLoggedIn) {
        void tryShowPopupNotice(false)
      }
    })
    return () => {
      offVpn?.()
      offPanel?.()
      offProxyState?.()
      offBackend?.()
    }
  }, [refreshQuota, refreshProxyState, refreshTunStatus, refreshBootstrap, refreshGuestConfig, tryShowPopupNotice])

  useEffect(() => {
    if (session.isLoggedIn) return
    void refreshGuestConfig()
  }, [session.isLoggedIn, session.apiBaseUrl, bootstrap?.fallbackRunning, refreshGuestConfig])

  useEffect(() => {
    if (!appConfig?.updateUrl) {
      setUpdateInfo(null)
      return
    }
    void window.api.app.checkUpdate().then(setUpdateInfo).catch(() => setUpdateInfo(null))
  }, [appConfig?.updateUrl])

  useEffect(() => {
    refreshQuota()
    window.api.panel.getAppConfig().then(setAppConfig).catch(() => {})
  }, [session, refreshQuota])

  useEffect(() => {
    if (!session.isLoggedIn) return
    void refreshProxyState()
  }, [session.isLoggedIn, refreshProxyState])

  useEffect(() => {
    if (!session.isLoggedIn || subscribeSyncing) return
    void tryShowPopupNotice(false)
  }, [session.isLoggedIn, subscribeSyncing, tryShowPopupNotice])

  useEffect(() => {
    evaluateSubscribeAlert()
  }, [evaluateSubscribeAlert])

  useEffect(() => {
    if (!session.isLoggedIn) return
    const timers = [400, 1200].map((ms) =>
      window.setTimeout(() => evaluateSubscribeAlert(), ms)
    )
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [session.isLoggedIn, evaluateSubscribeAlert])

  /** 登录后窗口重新激活时同步账户；订阅 YAML 由主进程每 10 分钟自动刷新 */
  useEffect(() => {
    if (!session.isLoggedIn) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncAccount()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [session.isLoggedIn, syncAccount])

  useEffect(() => {
    return () => {
      if (switchHintTimer.current) clearTimeout(switchHintTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!status.running) {
      setTraffic({ up: 0, down: 0 })
      return
    }
    const tick = () => window.api.vpn.getTraffic().then(setTraffic).catch(() => {})
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [status.running])

  const selectedNode =
    proxyState.selectedNode ??
    proxyState.nodes.find((n) => n.selected)?.name ??
    proxyState.groups.find((g) => g.name === proxyState.activeGroup)?.now

  const canConnect = status.coreReady && session.isLoggedIn && proxyState.nodes.length > 0

  const onToggle = useCallback(async () => {
    if (connectBusy) return

    const sub = session.subscribe
    if (sub && isSubscribeExpired(sub)) {
      openSubscribeAlert('expired', true)
      setConnectError('套餐已到期，请先购买套餐')
      return
    }
    if (sub && isTrafficExhausted(sub)) {
      openSubscribeAlert('traffic', true)
      setConnectError('流量已用尽，请购买流量或续费套餐')
      return
    }

    setConnectBusy(true)
    setConnectError('')
    try {
      const result = await window.api.vpn.toggle()
      setStatus(result.status)
      setProxyState(result.proxyState)
      void refreshTunStatus()
    } catch (err) {
      setConnectError(formatUserErrorMessage(err, '操作失败'))
      setStatus((s) => ({ ...s, message: msg, running: false }))
    } finally {
      setConnectBusy(false)
    }
  }, [connectBusy, refreshTunStatus, session.subscribe, openSubscribeAlert])

  const onLogin = async (e: React.FormEvent, rememberLogin = true) => {
    e.preventDefault()
    setLoginError('')
    setLoginBusy(true)
    try {
      const { session: nextSession, proxyState: nextProxyState } = await window.api.panel.login(
        email,
        password,
        undefined,
        rememberLogin
      )
      setSession(nextSession)
      setProxyState(nextProxyState)
      dismissedSubscribeAlertKey.current = null
      setTab('accelerate')
      setSubscribeSyncing(true)
      void window.api.panel
        .refresh()
        .then(({ session: syncedSession, proxyState: syncedProxyState }) => {
          setSession(syncedSession)
          setProxyState(syncedProxyState)
          void tryShowPopupNotice(false)
        })
        .catch((err) => {
          console.warn('[login] background subscribe sync failed:', err)
        })
        .finally(() => setSubscribeSyncing(false))
    } catch (err) {
      setLoginError(formatUserErrorMessage(err, '登录失败'))
    } finally {
      setLoginBusy(false)
    }
  }

  const onRegister = async (payload: { email: string; inviteCode?: string; emailCode?: string }) => {
    setRegisterError('')
    setLoginBusy(true)
    try {
      const { session: nextSession, proxyState: nextProxyState } = await window.api.panel.register(
        payload.email,
        password,
        { inviteCode: payload.inviteCode, emailCode: payload.emailCode }
      )
      setSession(nextSession)
      setProxyState(nextProxyState)
      dismissedSubscribeAlertKey.current = null
      setAuthView('login')
      setTab('accelerate')
      setSubscribeSyncing(true)
      void window.api.panel
        .refresh()
        .then(({ session: syncedSession, proxyState: syncedProxyState }) => {
          setSession(syncedSession)
          setProxyState(syncedProxyState)
          void tryShowPopupNotice(false)
        })
        .catch((err) => {
          console.warn('[register] background subscribe sync failed:', err)
        })
        .finally(() => setSubscribeSyncing(false))
    } catch (err) {
      setRegisterError(formatUserErrorMessage(err, '注册失败'))
    } finally {
      setLoginBusy(false)
    }
  }

  const onStartBootstrapProxy = async () => {
    setBootstrapBusy(true)
    setLoginError('')
    try {
      const s = await window.api.panel.startBootstrapProxy()
      setBootstrap(s)
      void refreshGuestConfig()
    } catch (err) {
      setLoginError(formatUserErrorMessage(err, '启动连接代理失败'))
    } finally {
      setBootstrapBusy(false)
    }
  }

  const onStopBootstrapProxy = async () => {
    setBootstrapBusy(true)
    try {
      const s = await window.api.panel.stopBootstrapProxy()
      setBootstrap(s)
    } catch (err) {
      setLoginError(formatUserErrorMessage(err, '关闭连接代理失败'))
    } finally {
      setBootstrapBusy(false)
    }
  }

  const onReloadRemoteConfig = async () => {
    setBootstrapBusy(true)
    setLoginError('')
    try {
      const s = await window.api.panel.reloadRemoteConfig()
      setBootstrap(s)
      void refreshGuestConfig()
    } catch (err) {
      setLoginError(formatUserErrorMessage(err, '重新加载配置失败'))
    } finally {
      setBootstrapBusy(false)
    }
  }

  const onLogout = async () => {
    const s = await window.api.panel.logout()
    setSession(s)
    dismissedSubscribeAlertKey.current = null
    setSubscribeAlert(null)
    setProxyState({ groups: [], activeGroup: '', nodes: [], source: 'none' })
    setQuota(null)
    setUserInfo(null)
  }

  const onOpenSupport = async () => {
    setSupportOpen(true)
    setSupportLoading(true)
    setSupportError(null)
    setSupportUrl(null)
    try {
      const url = await window.api.panel.getSupportUrl()
      if (!url) throw new Error('未配置在线客服')
      setSupportUrl(url)
    } catch (e) {
      setSupportError(formatUserErrorMessage(e, '无法打开在线客服'))
    } finally {
      setSupportLoading(false)
    }
  }

  const onCloseSupport = () => {
    setSupportOpen(false)
    setSupportUrl(null)
    setSupportError(null)
  }

  const onOpenSupportExternal = () => {
    if (!supportUrl) return
    void window.api.app.openExternal(supportUrl)
  }

  const onOpenSupportModal = () => {
    if (!supportUrl) return
    void window.api.app.openSupportModal(supportUrl)
  }

  const goShop = () => {
    setProfileTab('shop')
    setTab('profile')
  }

  return (
    <div className={`vpn-shell platform-${platform}`}>
      <div className="titlebar">
        <div className="traffic-lights">
          <button
            type="button"
            className="dot red"
            aria-label="关闭"
            onClick={() => void window.api.app.closeWindow()}
          />
          <button
            type="button"
            className="dot yellow"
            aria-label="最小化"
            onClick={() => void window.api.app.minimizeWindow()}
          />
          <button
            type="button"
            className="dot green"
            aria-label="最大化"
            onClick={() => void window.api.app.toggleMaximizeWindow()}
          />
        </div>
      </div>

      {updateInfo && (
        <div className="app-update-banner">
          <span>
            发现新版本 v{updateInfo.version}
            {updateInfo.body ? ` · ${updateInfo.body.slice(0, 60)}` : ''}
          </span>
          <div className="app-update-actions">
            {updateInfo.downloadUrl ? (
              <button
                type="button"
                className="app-update-btn primary"
                onClick={() => void window.api.app.openExternal(updateInfo.downloadUrl)}
              >
                立即更新
              </button>
            ) : null}
            {!updateInfo.forceUpdate && (
              <button type="button" className="app-update-btn" onClick={() => setUpdateInfo(null)}>
                稍后
              </button>
            )}
          </div>
        </div>
      )}

      {!session.isLoggedIn ? (
        authView === 'register' ? (
          <RegisterPage
            session={session}
            appConfig={appConfig}
            guestConfig={guestConfig ?? EMPTY_GUEST_CONFIG}
            email={email}
            password={password}
            registerError={registerError}
            busy={loginBusy}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onRegister={(payload) => void onRegister(payload)}
            onGoLogin={() => {
              setAuthView('login')
              setRegisterError('')
            }}
          />
        ) : (
          <LoginPage
            session={session}
            appConfig={appConfig}
            bootstrap={bootstrap}
            email={email}
            password={password}
            loginError={loginError}
            busy={loginBusy}
            bootstrapBusy={bootstrapBusy}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onLogin={onLogin}
            onGoRegister={() => {
              setAuthView('register')
              setLoginError('')
            }}
            onStartBootstrapProxy={() => void onStartBootstrapProxy()}
            onStopBootstrapProxy={() => void onStopBootstrapProxy()}
            onReloadRemoteConfig={() => void onReloadRemoteConfig()}
          />
        )
      ) : (
      <>
      <div className="vpn-body">
        <IconSidebar
          tab={tab}
          onTabChange={(t) => {
            setTab(t)
            if (t === 'profile') setProfileTab('account')
            if (t === 'accelerate' && session.isLoggedIn) void syncAccount()
          }}
          noticeEnabled={noticeEnabled && session.isLoggedIn}
          onNoticeClick={() => {
            void window.api.panel.getLatestNotice().then((n) => {
              if (n) setNoticePopup(n)
            })
          }}
        />

        <div className="vpn-main">
          {tab === 'accelerate' && (
            <AcceleratePage
              platform={platform}
              status={status}
              proxyState={proxyState}
              traffic={traffic}
              proxyMode={proxyMode}
              tunEnabled={tunEnabled}
              tunStatus={tunStatus}
              busy={connectBusy}
              subscribeSyncing={subscribeSyncing}
              connectError={connectError}
              sessionLoggedIn={session.isLoggedIn}
              selectedNode={selectedNode}
              canConnect={canConnect}
              onProxyModeChange={async (mode) => {
                const m = await window.api.vpn.setProxyMode(mode)
                setProxyMode(m)
              }}
              onTunModeChange={async (enabled) => {
                if (!enabled) {
                  try {
                    await window.api.vpn.setTunMode(false)
                    await refreshTunStatus()
                    setConnectError('')
                  } catch (err) {
                    setConnectError(formatUserErrorMessage(err, 'TUN 模式切换失败'))
                  }
                  return
                }
                try {
                  const ready = await window.api.vpn.checkTunAdminReady()
                  if (ready) {
                    await window.api.vpn.setTunMode(true)
                    await refreshTunStatus()
                    showSwitchHint('虚拟网卡组件已就绪')
                    setConnectError('')
                    return
                  }
                } catch {
                  /* fall through to install dialog */
                }
                setTunInstallOpen(true)
              }}
              switchHint={switchHint}
              onSelectNode={async (name) => {
                const wasRunning = status.running
                const s = await window.api.panel.selectNode(name)
                setProxyState(s)
                if (wasRunning) {
                  showSwitchHint(`已切换至：${name}`)
                } else {
                  showSwitchHint(`已选择：${name}`)
                }
              }}
              onDelayTest={async () => {
                try {
                  const s = await window.api.panel.delayTest()
                  setProxyState(s)
                  setConnectError('')
                } catch (err) {
                  setConnectError(formatUserErrorMessage(err, '测速失败'))
                }
              }}
              onConnect={() => void onToggle()}
            />
          )}

          {tab === 'profile' && (
            <ProfilePage
              session={session}
              userInfo={userInfo}
              busy={connectBusy}
              initialTab={profileTab}
              onGoShop={goShop}
              onBackToAccount={() => setProfileTab('account')}
              onLogout={onLogout}
              onRefreshSubscribe={async () => {
                setConnectBusy(true)
                try {
                  const r = await window.api.panel.refresh()
                  setSession(r.session)
                  setProxyState(r.proxyState)
                  refreshQuota()
                } finally {
                  setConnectBusy(false)
                }
              }}
              onSessionUpdate={setSession}
            />
          )}
        </div>

        {tab === 'accelerate' && session.isLoggedIn && (
          <AccountPanel
            session={session}
            quota={quota}
            userInfo={userInfo}
            supportEnabled={appConfig?.hasOnlineSupport === true}
            onBuyTraffic={() => setBuyTrafficOpen(true)}
            onBuyPlan={goShop}
            onInvite={() => setInviteOpen(true)}
            onSupport={() => void onOpenSupport()}
          />
        )}
      </div>

      {noticePopup && (
        <NoticePopup notice={noticePopup} onClose={() => setNoticePopup(null)} />
      )}

      <BuyTrafficModal
        open={buyTrafficOpen}
        session={session}
        onClose={() => setBuyTrafficOpen(false)}
        onSessionUpdate={(s) => {
          setSession(s)
          dismissedSubscribeAlertKey.current = null
          evaluateSubscribeAlert()
        }}
        onComplete={() => {
          refreshQuota()
          dismissedSubscribeAlertKey.current = null
          evaluateSubscribeAlert()
        }}
      />

      {subscribeAlert && (
        <SubscribeAlertModal
          kind={subscribeAlert}
          open={subscribeAlert != null}
          onClose={closeSubscribeAlert}
          onBuyPlan={() => {
            closeSubscribeAlert()
            goShop()
          }}
          onBuyTraffic={() => {
            closeSubscribeAlert()
            setBuyTrafficOpen(true)
          }}
        />
      )}

      <InviteModal
        open={inviteOpen}
        appConfig={appConfig}
        onClose={() => setInviteOpen(false)}
        onBalanceChange={refreshQuota}
      />

      <SupportModal
        open={supportOpen}
        url={supportUrl}
        loading={supportLoading}
        error={supportError}
        onClose={onCloseSupport}
        onOpenExternal={onOpenSupportExternal}
        onOpenModalWindow={onOpenSupportModal}
      />

      <TunInstallDialog
        open={tunInstallOpen}
        busy={tunInstallBusy}
        platform={platform}
        onCancel={() => setTunInstallOpen(false)}
        onConfirm={() => {
          void (async () => {
            setTunInstallBusy(true)
            setConnectError('')
            try {
              await window.api.vpn.setTunMode(true)
              await refreshTunStatus()
              setTunInstallOpen(false)
              showSwitchHint('虚拟网卡安装成功，请重新连接以生效')
            } catch (err) {
              setConnectError(formatUserErrorMessage(err, '虚拟网卡安装失败'))
            } finally {
              setTunInstallBusy(false)
            }
          })()
        }}
      />
      </>
      )}
    </div>
  )
}

export default App
