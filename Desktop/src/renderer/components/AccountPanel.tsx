import type { PanelSession, TrafficQuota } from '@shared/types/panel'
import type { UserInfo } from '@shared/types/commerce'

interface AccountPanelProps {
  session: PanelSession
  quota: TrafficQuota | null
  userInfo: UserInfo | null
  supportEnabled?: boolean
  onBuyTraffic: () => void
  onBuyPlan: () => void
  onInvite: () => void
  onSupport: () => void
}

export function AccountPanel({
  session,
  quota,
  userInfo,
  supportEnabled,
  onBuyTraffic,
  onBuyPlan,
  onInvite,
  onSupport
}: AccountPanelProps) {
  const balance = userInfo?.balance != null ? (userInfo.balance / 100).toFixed(2) : '0.00'
  const planName = session.subscribe?.plan?.name ?? '—'
  const expired = session.subscribe?.expired_at
    ? new Date(session.subscribe.expired_at * 1000).toLocaleDateString('zh-CN')
    : '—'

  return (
    <aside className="account-panel">
      <div className="account-stat">
        <div className="stat-icon stat-wallet">💰</div>
        <div>
          <p className="stat-title">账户余额</p>
          <p className="stat-num">{balance}</p>
        </div>
      </div>

      <div className="account-stat">
        <div className="stat-icon stat-crown">👑</div>
        <div>
          <p className="stat-title">会员等级</p>
          <p className="stat-num stat-text">{planName}</p>
        </div>
      </div>

      <div className="account-stat">
        <div className="stat-icon stat-cal">📅</div>
        <div>
          <p className="stat-title">等级过期</p>
          <p className="stat-num stat-text">{expired}</p>
        </div>
      </div>

      {quota && (
        <div className="account-quota">
          <div className="quota-row">
            <span>剩余流量</span>
            <span>
              {quota.usedLabel} / {quota.totalLabel} GB
            </span>
          </div>
          <div className="quota-bar">
            <div className="quota-bar-fill" style={{ width: `${100 - quota.percent}%` }} />
          </div>
        </div>
      )}

      <div className="action-stack">
        <button type="button" className="action-btn action-blue" onClick={onBuyPlan}>
          <span>购买套餐</span>
          <span className="action-arrow">↗</span>
        </button>
        <button type="button" className="action-btn action-green" onClick={onBuyTraffic}>
          <span>购买流量</span>
          <span className="action-arrow">↗</span>
        </button>
        <button type="button" className="action-btn action-pink" onClick={onInvite}>
          <span>邀请好友</span>
          <span className="action-arrow">↗</span>
        </button>
        {supportEnabled && (
          <button type="button" className="action-btn action-purple" onClick={onSupport}>
            <span>在线客服</span>
            <span className="action-arrow">💬</span>
          </button>
        )}
      </div>
    </aside>
  )
}
