import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { InviteCode, InviteData, UserCommConfig } from '@shared/types/invite'
import type { PublicAppConfig } from '@shared/types/panel'
import type { UserInfo } from '@shared/types/commerce'
import { buildInviteUrl } from '@shared/utils/invite-link'
import { formatUserErrorMessage } from '@shared/utils/error-message'
import { formatCentsDisplay } from '../utils/invite-link'

interface InviteModalProps {
  open: boolean
  appConfig: PublicAppConfig | null
  onClose: () => void
  onBalanceChange?: () => void
}

type SubDialog = 'transfer' | 'withdraw' | null

function formatMoney(amount: number, symbol = '¥'): string {
  return `${symbol}${amount.toFixed(2)}`
}

function formatDate(ts: number): string {
  if (!ts) return '—'
  return new Date(ts * 1000).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function InviteSection({
  title,
  icon,
  action,
  children
}: {
  title: string
  icon: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="invite-section">
      <div className="invite-section-head">
        <span className="invite-section-icon">{icon}</span>
        <h4>{title}</h4>
        {action}
      </div>
      {children}
    </section>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`invite-stat ${accent ? 'invite-stat-accent' : ''}`}>
      <span className="invite-stat-label">{label}</span>
      <span className="invite-stat-value">{value}</span>
    </div>
  )
}

export function InviteModal({ open, appConfig, onClose, onBalanceChange }: InviteModalProps) {
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [inviteData, setInviteData] = useState<InviteData | null>(null)
  const [commConfig, setCommConfig] = useState<UserCommConfig | null>(null)
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [subDialog, setSubDialog] = useState<SubDialog>(null)
  const [transferAmount, setTransferAmount] = useState('')
  const [withdrawMethod, setWithdrawMethod] = useState('')
  const [withdrawAccount, setWithdrawAccount] = useState('')

  const [resolvedConfig, setResolvedConfig] = useState<PublicAppConfig | null>(appConfig)

  const currencySymbol = commConfig?.currency_symbol ?? '¥'
  const linkBase = resolvedConfig?.inviteLinkBase ?? appConfig?.inviteLinkBase ?? ''

  const showToast = (text: string) => {
    setToast(text)
    setTimeout(() => setToast(''), 2500)
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [invite, comm, info] = await Promise.all([
        window.api.panel.fetchInviteCodes(),
        window.api.panel.getUserCommConfig(),
        window.api.panel.getUserInfo().catch(() => null)
      ])
      setInviteData(invite)
      setCommConfig(comm)
      setUserInfo(info)
      if (comm.withdraw_methods.length > 0) setWithdrawMethod(comm.withdraw_methods[0]!)
    } catch (e) {
      setError(formatUserErrorMessage(e, '加载失败'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      void loadData()
      window.api.panel.getAppConfig().then(setResolvedConfig).catch(() => {})
    } else {
      setSubDialog(null)
      setTransferAmount('')
      setWithdrawAccount('')
      setError('')
      setToast('')
    }
  }, [open, loadData])

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`${label}已复制`)
    } catch {
      setError('复制失败，请手动复制')
    }
  }

  const onGenerate = async () => {
    setActionLoading(true)
    setError('')
    try {
      await window.api.panel.generateInviteCode()
      const [invite, config] = await Promise.all([
        window.api.panel.fetchInviteCodes(),
        window.api.panel.getAppConfig()
      ])
      setInviteData(invite)
      setResolvedConfig(config)
      const base = config.inviteLinkBase
      const latest = invite.codes[0]
      if (latest) {
        const link = buildInviteUrl(base, latest.code)
        if (link) {
          await copyText(link, '邀请链接')
        } else {
          showToast('邀请链接已生成')
        }
      } else {
        showToast('邀请链接已生成')
      }
    } catch (e) {
      setError(formatUserErrorMessage(e, '生成失败，请稍后重试'))
    } finally {
      setActionLoading(false)
    }
  }

  const onTransfer = async () => {
    const yuan = parseFloat(transferAmount)
    const max = inviteData?.availableCommission ?? 0
    if (!Number.isFinite(yuan) || yuan <= 0) {
      setError('请输入有效金额')
      return
    }
    if (yuan > max + 0.001) {
      setError(`最多可划转 ${formatMoney(max, currencySymbol)}`)
      return
    }
    setActionLoading(true)
    setError('')
    try {
      await window.api.panel.transferCommission(Math.round(yuan * 100))
      showToast('划转成功，已计入账户余额')
      setSubDialog(null)
      setTransferAmount('')
      await loadData()
      onBalanceChange?.()
    } catch (e) {
      setError(formatUserErrorMessage(e, '划转失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const onWithdraw = async () => {
    if (!withdrawMethod || !withdrawAccount.trim()) {
      setError('请填写提现方式和账号')
      return
    }
    setActionLoading(true)
    setError('')
    try {
      await window.api.panel.withdrawCommission(withdrawMethod, withdrawAccount.trim())
      showToast('提现申请已提交')
      setSubDialog(null)
      setWithdrawAccount('')
      await loadData()
    } catch (e) {
      setError(formatUserErrorMessage(e, '提现失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const renderLinkCard = (item: InviteCode, featured = false) => {
    const link = buildInviteUrl(linkBase, item.code)
    return (
      <div key={item.id} className={`invite-code-card ${featured ? 'invite-code-featured' : ''}`}>
        <div className="invite-code-main">
          <span className="invite-code-label">{featured ? '我的邀请链接' : '邀请链接'}</span>
          {link ? (
            <code className="invite-link-main" title={link}>
              {link}
            </code>
          ) : (
            <p className="hint">无法生成链接，请检查远程配置 host_source 或 InviteLink</p>
          )}
          <p className="hint invite-code-meta">
            {formatDate(item.created_at)} · 已访问 {item.pv} 次
          </p>
        </div>
        <div className="invite-code-actions">
          <button
            type="button"
            className="primary-btn invite-copy-link"
            disabled={!link}
            onClick={() => void copyText(link, '邀请链接')}
          >
            复制链接
          </button>
        </div>
      </div>
    )
  }

  if (!open) return null

  const available = inviteData?.availableCommission ?? 0
  const canWithdraw =
    commConfig && !commConfig.withdraw_close && commConfig.withdraw_methods.length > 0

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card invite-modal" onClick={(e) => e.stopPropagation()}>
        <div className="invite-modal-head">
          <div>
            <h3 className="modal-title">邀请返利</h3>
            <p className="hint invite-subtitle">邀请好友注册，获得佣金返利</p>
          </div>
          <button type="button" className="ghost-btn invite-refresh" onClick={() => void loadData()} disabled={loading}>
            ↻ 刷新
          </button>
        </div>

        {toast && <div className="invite-toast">{toast}</div>}
        {error && <p className="error invite-error">{error}</p>}

        {loading && !inviteData && (
          <div className="invite-loading">
            <p className="hint">加载中…</p>
          </div>
        )}

        {inviteData && (
          <>
            <InviteSection title="邀请统计" icon="📊">
              <div className="invite-stats invite-stats-3">
                <StatCard label="邀请人数" value={String(inviteData.totalInvites)} />
                <StatCard label="返利比例" value={`${inviteData.commissionRate}%`} />
                <StatCard
                  label="累计返利"
                  value={formatMoney(inviteData.totalEarned, currencySymbol)}
                />
                <StatCard
                  label="确认中"
                  value={formatMoney(inviteData.confirmingCommission, currencySymbol)}
                />
                <StatCard
                  label="可提现佣金"
                  value={formatMoney(available, currencySymbol)}
                  accent
                />
              </div>
            </InviteSection>

            <InviteSection title="账户信息" icon="💰">
              <div className="invite-balance-row">
                <div className="invite-balance-card">
                  <span className="invite-stat-label">账户余额</span>
                  <span className="invite-balance-value">
                    {formatCentsDisplay(userInfo?.balance, currencySymbol)}
                  </span>
                </div>
                <div className="invite-balance-card invite-balance-commission">
                  <span className="invite-stat-label">佣金余额</span>
                  <span className="invite-balance-value">{formatMoney(available, currencySymbol)}</span>
                </div>
              </div>
              <div className="invite-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={actionLoading || available <= 0}
                  onClick={() => {
                    setSubDialog('transfer')
                    setTransferAmount(available > 0 ? available.toFixed(2) : '')
                    setError('')
                  }}
                >
                  划转到余额
                </button>
                {canWithdraw && (
                  <button
                    type="button"
                    className="ghost-btn"
                    disabled={actionLoading || available <= 0}
                    onClick={() => {
                      setSubDialog('withdraw')
                      setError('')
                    }}
                  >
                    申请提现
                  </button>
                )}
              </div>
            </InviteSection>

            <InviteSection
              title="邀请链接"
              icon="🔗"
              action={
                <button
                  type="button"
                  className="invite-add-btn"
                  disabled={actionLoading || loading}
                  onClick={() => void onGenerate()}
                >
                  {actionLoading ? '生成中…' : '+ 生成'}
                </button>
              }
            >
              {inviteData.codes.length === 0 ? (
                <div className="invite-empty">
                  <span className="invite-empty-icon">🎁</span>
                  <p>还没有邀请链接</p>
                  <p className="hint">生成后分享给好友，好友通过链接注册即可获得返利</p>
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={actionLoading}
                    onClick={() => void onGenerate()}
                  >
                    {actionLoading ? '生成中…' : '立即生成邀请链接'}
                  </button>
                </div>
              ) : (
                <div className="invite-codes-list">
                  {renderLinkCard(inviteData.codes[0]!, true)}
                  {inviteData.codes.slice(1).map((item) => renderLinkCard(item))}
                </div>
              )}
            </InviteSection>
          </>
        )}

        <button type="button" className="link-btn modal-close" onClick={onClose}>
          关闭
        </button>

        {subDialog === 'transfer' && inviteData && (
          <div className="invite-sub-backdrop" onClick={() => setSubDialog(null)}>
            <div className="invite-sub-dialog card" onClick={(e) => e.stopPropagation()}>
              <h4>佣金划转到余额</h4>
              <p className="hint invite-transfer-warn">
                划转后计入账户余额，可用于购买套餐，不可撤销
              </p>
              <p className="hint">
                可划转 {formatMoney(available, currencySymbol)}
              </p>
              <div className="invite-transfer-input-row">
                <span className="invite-currency-prefix">{currencySymbol}</span>
                <input
                  className="modal-input"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="划转金额"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="link-btn invite-fill-all"
                onClick={() => setTransferAmount(available.toFixed(2))}
              >
                全部划转
              </button>
              <div className="invite-sub-actions">
                <button type="button" className="ghost-btn" onClick={() => setSubDialog(null)}>
                  取消
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={actionLoading}
                  onClick={() => void onTransfer()}
                >
                  {actionLoading ? '处理中…' : '确认划转'}
                </button>
              </div>
            </div>
          </div>
        )}

        {subDialog === 'withdraw' && commConfig && (
          <div className="invite-sub-backdrop" onClick={() => setSubDialog(null)}>
            <div className="invite-sub-dialog card" onClick={(e) => e.stopPropagation()}>
              <h4>佣金提现</h4>
              <p className="hint">可提现 {formatMoney(available, currencySymbol)}</p>
              <label className="label">提现方式</label>
              <select
                className="modal-input"
                value={withdrawMethod}
                onChange={(e) => setWithdrawMethod(e.target.value)}
              >
                {commConfig.withdraw_methods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <label className="label">提现账号</label>
              <input
                className="modal-input"
                placeholder="请输入收款账号"
                value={withdrawAccount}
                onChange={(e) => setWithdrawAccount(e.target.value)}
              />
              <div className="invite-sub-actions">
                <button type="button" className="ghost-btn" onClick={() => setSubDialog(null)}>
                  取消
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={actionLoading}
                  onClick={() => void onWithdraw()}
                >
                  {actionLoading ? '提交中…' : '提交申请'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
