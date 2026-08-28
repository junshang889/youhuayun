import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GuestConfig } from '@shared/types/guest-config'
import type { PanelSession, PublicAppConfig } from '@shared/types/panel'
import { LoginProgressBar } from '../components/LoginProgressBar'
import { formatUserErrorMessage } from '@shared/utils/error-message'

interface RegisterPageProps {
  session: PanelSession
  appConfig: PublicAppConfig | null
  guestConfig: GuestConfig
  email: string
  password: string
  registerError: string
  busy: boolean
  onEmailChange: (v: string) => void
  onPasswordChange: (v: string) => void
  onRegister: (payload: { email: string; inviteCode?: string; emailCode?: string }) => void
  onGoLogin: () => void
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

function MailCodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" strokeLinecap="round" />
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

function EmailCountdownButton({
  disabled,
  onSend
}: {
  disabled: boolean
  onSend: () => Promise<void>
}) {
  const [countdown, setCountdown] = useState(0)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (countdown <= 0) return
    const id = window.setInterval(() => {
      setCountdown((v) => (v > 0 ? v - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [countdown])

  const handleClick = async () => {
    if (countdown > 0 || sending || disabled) return
    setSending(true)
    try {
      await onSend()
      setCountdown(60)
    } catch {
      /* 错误由 onSend 自行展示 */
    } finally {
      setSending(false)
    }
  }

  return (
    <button
      type="button"
      className="login-code-btn"
      disabled={disabled || sending || countdown > 0}
      onClick={() => void handleClick()}
    >
      {sending ? '发送中…' : countdown > 0 ? `${countdown}s` : '获取验证码'}
    </button>
  )
}

export function RegisterPage({
  session,
  appConfig,
  guestConfig,
  email,
  password,
  registerError,
  busy,
  onEmailChange,
  onPasswordChange,
  onRegister,
  onGoLogin
}: RegisterPageProps) {
  const [showPassword, setShowPassword] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [selectedSuffix, setSelectedSuffix] = useState<string | null>(null)
  const [sendCodeError, setSendCodeError] = useState('')
  const [fieldError, setFieldError] = useState('')

  const brandName = appConfig?.brandName ?? session.brandName ?? '穿云加速'
  const logoUrl = appConfig?.logoUrl?.trim() ?? guestConfig.logoUrl?.trim() ?? ''
  const tagline =
    appConfig?.appDescription?.trim() ||
    '稳定高速的网络加速服务，畅享全球互联体验。安全加密、智能分流、一键连接，让每一次访问都畅通无阻。'
  const carouselImages = (appConfig?.carousel ?? [])
    .map((item) => item.imageUrl.trim())
    .filter(Boolean)
  const [carouselIndex, setCarouselIndex] = useState(0)

  const whitelist = guestConfig.emailWhitelistSuffix
  const hasWhitelist = whitelist.length > 0
  const requireEmailVerify = guestConfig.isEmailVerify
  const requireInviteCode = guestConfig.isInviteForce

  useEffect(() => {
    if (whitelist.length > 0 && !selectedSuffix) {
      setSelectedSuffix(whitelist[0])
    }
  }, [whitelist, selectedSuffix])

  useEffect(() => {
    if (carouselImages.length <= 1) return
    const id = window.setInterval(() => {
      setCarouselIndex((i) => (i + 1) % carouselImages.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [carouselImages.length])

  const resolveFullEmail = useCallback((): string => {
    const trimmed = email.trim()
    if (!trimmed) return ''
    if (trimmed.includes('@') || !hasWhitelist || !selectedSuffix) return trimmed
    return `${trimmed}@${selectedSuffix}`
  }, [email, hasWhitelist, selectedSuffix])

  const handleEmailChange = (value: string) => {
    if (hasWhitelist && value.includes('@')) {
      const [prefix, suffix] = value.split('@')
      if (suffix && whitelist.includes(suffix)) {
        setSelectedSuffix(suffix)
        onEmailChange(prefix)
        return
      }
    }
    onEmailChange(value)
  }

  const fullEmail = useMemo(() => resolveFullEmail(), [resolveFullEmail])

  const handleSendEmailCode = async () => {
    setSendCodeError('')
    setFieldError('')
    const target = resolveFullEmail()
    if (!target || !target.includes('@')) {
      setSendCodeError('请先填写有效邮箱')
      throw new Error('invalid email')
    }
    await window.api.panel.sendEmailVerify(target, false)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFieldError('')
    setSendCodeError('')

    const targetEmail = resolveFullEmail()
    if (!targetEmail.includes('@')) {
      setFieldError('请填写有效邮箱')
      return
    }
    if (password.length < 6) {
      setFieldError('密码至少 6 位')
      return
    }
    if (password !== confirmPassword) {
      setFieldError('两次输入的密码不一致')
      return
    }
    if (requireEmailVerify && !emailCode.trim()) {
      setFieldError('请填写邮箱验证码')
      return
    }
    if (requireInviteCode && !inviteCode.trim()) {
      setFieldError('请填写邀请码')
      return
    }

    onRegister({
      email: targetEmail,
      inviteCode: requireInviteCode ? inviteCode.trim() : inviteCode.trim() || undefined,
      emailCode: requireEmailVerify ? emailCode.trim() : undefined
    })
  }

  const displayError =
    fieldError ||
    sendCodeError ||
    (registerError && !busy ? formatUserErrorMessage(registerError, '注册失败') : '')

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
          {logoUrl ? <img src={logoUrl} alt="" className="login-logo" /> : null}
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
            <p className="login-form-welcome">创建 {brandName} 账号</p>
            <p className="login-form-sub">填写信息完成注册</p>
          </div>
        </div>

        <form className={`login-form ${busy ? 'is-busy' : ''}`} onSubmit={handleSubmit}>
          {hasWhitelist ? (
            <div className="login-field login-field-suffix">
              <span className="login-field-icon">
                <UserIcon />
              </span>
              <input
                type="text"
                className="login-input"
                placeholder="邮箱前缀"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                autoComplete="username"
                required
                disabled={busy}
              />
              <span className="login-suffix-at">@</span>
              <select
                className="login-suffix-select"
                value={selectedSuffix ?? whitelist[0]}
                onChange={(e) => setSelectedSuffix(e.target.value)}
                disabled={busy}
              >
                {whitelist.map((suffix) => (
                  <option key={suffix} value={suffix}>
                    {suffix}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="login-field">
              <span className="login-field-icon">
                <UserIcon />
              </span>
              <input
                type="email"
                className="login-input"
                placeholder="邮箱"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                autoComplete="username"
                required
                disabled={busy}
              />
            </div>
          )}

          {requireEmailVerify && (
            <div className="login-field login-field-code">
              <span className="login-field-icon">
                <MailCodeIcon />
              </span>
              <input
                type="text"
                className="login-input"
                placeholder="邮箱验证码"
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value)}
                autoComplete="one-time-code"
                required
                disabled={busy}
              />
              <EmailCountdownButton
                disabled={busy || !fullEmail.includes('@')}
                onSend={async () => {
                  try {
                    await handleSendEmailCode()
                  } catch (err) {
                    setSendCodeError(formatUserErrorMessage(err, '发送验证码失败'))
                    throw err
                  }
                }}
              />
            </div>
          )}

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
              autoComplete="new-password"
              required
              minLength={6}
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

          <div className="login-field">
            <span className="login-field-icon">
              <LockIcon />
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              className="login-input"
              placeholder="确认密码"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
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

          {requireInviteCode && (
            <div className="login-field">
              <span className="login-field-icon">
                <UserIcon />
              </span>
              <input
                type="text"
                className="login-input"
                placeholder="邀请码"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
                disabled={busy}
              />
            </div>
          )}

          {displayError && !busy && <p className="error login-error">{displayError}</p>}

          <LoginProgressBar active={busy} failed={Boolean(registerError || fieldError)} />

          <button type="submit" className="login-submit" disabled={busy}>
            {busy ? '正在注册…' : '注册'}
          </button>

          <p className="login-register">
            已有账号？
            <button type="button" className="login-link-btn" onClick={onGoLogin}>
              返回登录
            </button>
          </p>
        </form>
      </main>
    </div>
  )
}
