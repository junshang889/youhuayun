import type { SubscribeAlertKind } from '@shared/utils/subscribe-status'

interface SubscribeAlertModalProps {
  kind: SubscribeAlertKind
  open: boolean
  onClose: () => void
  onBuyPlan: () => void
  onBuyTraffic: () => void
}

const COPY: Record<
  SubscribeAlertKind,
  { title: string; body: string }
> = {
  expired: {
    title: '套餐已到期',
    body: '您的订阅已到期或未购买套餐，请购买套餐后继续使用。'
  },
  traffic: {
    title: '流量已用尽',
    body: '当前套餐流量已用尽，请购买流量重置包或续费套餐。'
  }
}

export function SubscribeAlertModal({
  kind,
  open,
  onClose,
  onBuyPlan,
  onBuyTraffic
}: SubscribeAlertModalProps) {
  if (!open) return null

  const { title, body } = COPY[kind]

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card subscribe-alert-modal" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{title}</h3>
        <p className="subscribe-alert-body">{body}</p>
        <div className="subscribe-alert-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>
            稍后再说
          </button>
          {kind === 'traffic' && (
            <button type="button" className="subscribe-alert-secondary" onClick={onBuyTraffic}>
              购买流量
            </button>
          )}
          <button type="button" className="subscribe-alert-primary" onClick={onBuyPlan}>
            {kind === 'expired' ? '购买套餐' : '续费套餐'}
          </button>
        </div>
      </div>
    </div>
  )
}
