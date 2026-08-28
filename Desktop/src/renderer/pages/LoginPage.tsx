import { useEffect, useState } from 'react'

import type { BootstrapStatus } from '@shared/types/bootstrap'

import type { PanelSession, PublicAppConfig } from '@shared/types/panel'

import { LoginProgressBar } from '../components/LoginProgressBar'

import { formatUserErrorMessage } from '@shared/utils/error-message'



const STORAGE_REMEMBER = 'loginRememberEmail'

const STORAGE_EMAIL = 'loginSavedEmail'



interface LoginPageProps {

  session: PanelSession

  appConfig: PublicAppConfig | null

  bootstrap: BootstrapStatus | null

  email: string

  password: string

  loginError: string

  busy: boolean

  bootstrapBusy: boolean

  onEmailChange: (v: string) => void

  onPasswordChange: (v: string) => void

  onLogin: (e: React.FormEvent, rememberLogin: boolean) => void

  onGoRegister: () => void

  onStartBootstrapProxy: () => void

  onStopBootstrapProxy: () => void

  onReloadRemoteConfig: () => void

}



function UserIcon() {

  return (

    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>

      <circle cx="12" cy="8" r="4" />

      <path d="M5 20c0-4 3.5-6 7-6s7 2 7 6" strokeLinecap="round" />

    </svg>

  )

}



function LockIcon() {

  return (

    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>

      <rect x="5" y="11" width="14" height="10" rx="2" />

      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />

    </svg>

  )

}



function EyeIcon({ open }: { open: boolean }) {

  if (open) {

    return (

      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>

        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />

        <circle cx="12" cy="12" r="3" />

      </svg>

    )

  }

  return (

    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>

      <path d="M3 3l18 18" strokeLinecap="round" />

      <path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.1M6.7 6.7C4.6 8.1 3 10 3 10s3.5 7 10 7c1.8 0 3.4-.5 4.7-1.3M14 6.5A3 3 0 0 1 16.5 6 3 3 0 0 1 21 10" />

    </svg>

  )

}



export function LoginPage({

  session,

  appConfig,

  bootstrap,

  email,

  password,

  loginError,

  busy,

  bootstrapBusy,

  onEmailChange,

  onPasswordChange,

  onLogin,

  onGoRegister,

  onStartBootstrapProxy,

  onStopBootstrapProxy,

  onReloadRemoteConfig

}: LoginPageProps) {

  const [showPassword, setShowPassword] = useState(false)

  const [autoLogin, setAutoLogin] = useState(true)



  const brandName = appConfig?.brandName ?? session.brandName ?? '穿云加速'

  const logoUrl = appConfig?.logoUrl?.trim() ?? ''

  const tagline =

    appConfig?.appDescription?.trim() ||

    '稳定高速的网络加速服务，畅享全球互联体验。安全加密、智能分流、一键连接，让每一次访问都畅通无阻。'

  const carouselImages = (appConfig?.carousel ?? [])

    .map((item) => item.imageUrl.trim())

    .filter(Boolean)

  const [carouselIndex, setCarouselIndex] = useState(0)

  const hostSource = appConfig?.hostSource?.replace(/\/+$/, '') ?? ''

  const configError = session.error

  const showBootstrap =

    bootstrap?.fallbackAvailable ||

    Boolean(configError) ||

    bootstrap?.fallbackRunning ||

    bootstrap?.apiNeedsProxy



  useEffect(() => {

    if (carouselImages.length <= 1) return

    const id = window.setInterval(() => {

      setCarouselIndex((i) => (i + 1) % carouselImages.length)

    }, 6000)

    return () => window.clearInterval(id)

  }, [carouselImages.length])



  useEffect(() => {

    const remember = localStorage.getItem(STORAGE_REMEMBER) !== '0'

    setAutoLogin(remember)

    if (remember) {

      const saved = localStorage.getItem(STORAGE_EMAIL)

      if (saved && !email) onEmailChange(saved)

    }

  }, [email, onEmailChange])



  const persistRemember = (checked: boolean, value: string) => {

    localStorage.setItem(STORAGE_REMEMBER, checked ? '1' : '0')

    if (checked) localStorage.setItem(STORAGE_EMAIL, value)

    else localStorage.removeItem(STORAGE_EMAIL)

  }



  const siteOrigin = (): string => {

    if (hostSource) return hostSource

    const api = session.apiBaseUrl

    if (!api) return ''

    try {

      return new URL(api).origin

    } catch {

      return ''

    }

  }



  const openSite = (path: string) => {

    const base = siteOrigin()

    if (!base) return

    void window.api.app.openExternal(`${base}${path}`)

  }



  const handleSubmit = (e: React.FormEvent) => {

    persistRemember(autoLogin, email)

    onLogin(e, autoLogin)

  }



  return (

    <div className="login-page">

      <aside className="login-visual">

        <div

          className="login-visual-bg"

          style={

            carouselImages.length > 0

              ? {

                  backgroundImage: `url(${carouselImages[carouselIndex]})`,

                  backgroundSize: 'cover',

                  backgroundPosition: 'center'

                }

              : undefined

          }

        />

        <div className="login-visual-moon" />

        <div className="login-visual-content">

          {logoUrl ? (

            <img src={logoUrl} alt="" className="login-logo" />

          ) : null}

          <h1 className="login-brand">{brandName}</h1>

          <p className="login-tagline">{tagline}</p>

        </div>

      </aside>



      <main className="login-form-panel">

        <div className="login-form-header">

          {logoUrl ? (

            <img src={logoUrl} alt="" className="login-form-logo" />

          ) : (

            <div className="login-form-logo-fallback" aria-hidden>

              {brandName.slice(0, 1)}

            </div>

          )}

          <div>

            <p className="login-form-welcome">欢迎使用 {brandName}</p>

            <p className="login-form-sub">登录您的账号以继续</p>

          </div>

        </div>

        <form className={`login-form ${busy ? 'is-busy' : ''}`} onSubmit={handleSubmit}>

          <div className="login-field">

            <span className="login-field-icon">

              <UserIcon />

            </span>

            <input

              type="email"

              className="login-input"

              placeholder="邮箱 / 账号"

              value={email}

              onChange={(e) => onEmailChange(e.target.value)}

              autoComplete="username"

              required

              disabled={busy}

            />

          </div>



          <div className="login-field">

            <span className="login-field-icon">

              <LockIcon />

            </span>

            <input

              type={showPassword ? 'text' : 'password'}

              className="login-input"

              placeholder="密码"

              value={password}

              onChange={(e) => onPasswordChange(e.target.value)}

              autoComplete="current-password"

              required

              disabled={busy}

            />

            <button

              type="button"

              className="login-eye-btn"

              onClick={() => setShowPassword((v) => !v)}

              aria-label={showPassword ? '隐藏密码' : '显示密码'}

              disabled={busy}

            >

              <EyeIcon open={showPassword} />

            </button>

          </div>



          <div className="login-options">

            <label className="login-checkbox">

              <input

                type="checkbox"

                checked={autoLogin}

                onChange={(e) => {

                  setAutoLogin(e.target.checked)

                  persistRemember(e.target.checked, email)

                }}

              />

              <span className="login-checkbox-box" />

              <span>自动登录</span>

            </label>

            {siteOrigin() && (

              <button type="button" className="login-link-btn" onClick={() => openSite('/#/forget')}>

                忘记密码

              </button>

            )}

          </div>



          {configError && !showBootstrap && (

            <p className="error login-config-error">{configError}</p>

          )}



          {loginError && !busy && (

            <p className="error login-error">{formatUserErrorMessage(loginError, '登录失败')}</p>

          )}



          <LoginProgressBar active={busy} failed={Boolean(loginError)} />



          {showBootstrap && (

            <div className="login-bootstrap-card">

              <div className="login-bootstrap-head">

                <strong>API 连接辅助</strong>

                {bootstrap?.fallbackRunning && (

                  <span className="login-bootstrap-badge on">代理已启动</span>

                )}

              </div>

              <p className="login-bootstrap-desc">

                {configError

                  ? '当前网络可能无法直连面板或 OSS 配置。可启动内置连接代理后再试登录。'

                  : '部分地区无法直连 API 时，可先启动连接代理。'}

              </p>

              {configError && <p className="error login-config-error">{configError}</p>}

              <div className="login-bootstrap-actions">

                {!bootstrap?.fallbackRunning ? (

                  <button

                    type="button"

                    className="login-bootstrap-btn primary"

                    disabled={bootstrapBusy || !bootstrap?.fallbackAvailable}

                    onClick={onStartBootstrapProxy}

                  >

                    {bootstrapBusy ? '启动中…' : '启动连接代理'}

                  </button>

                ) : (

                  <button

                    type="button"

                    className="login-bootstrap-btn"

                    disabled={bootstrapBusy}

                    onClick={onStopBootstrapProxy}

                  >

                    关闭连接代理

                  </button>

                )}

                <button

                  type="button"

                  className="login-bootstrap-btn ghost"

                  disabled={bootstrapBusy}

                  onClick={onReloadRemoteConfig}

                >

                  重新加载配置

                </button>

              </div>

              {!bootstrap?.fallbackAvailable && (

                <p className="login-bootstrap-tip">未配置 fallback_proxies，请联系管理员在远程配置中添加。</p>

              )}

            </div>

          )}



          <button type="submit" className="login-submit" disabled={busy}>

            {busy ? '正在登录…' : '登录'}

          </button>



          <p className="login-register">

            还没有账号？

            <button type="button" className="login-link-btn" onClick={onGoRegister}>

              立即注册

            </button>

          </p>

        </form>

      </main>

    </div>

  )

}

