import { useEffect, useState } from 'react'
import type { Plan } from '@shared/types/commerce'
import type { PanelSession } from '@shared/types/panel'
import { PlanPayModal } from './PlanPayModal'
import { formatUserErrorMessage } from '@shared/utils/error-message'

interface BuyTrafficModalProps {
  open: boolean
  session: PanelSession
  onClose: () => void
  onSessionUpdate: (s: PanelSession) => void
  onComplete?: () => void
}

export function BuyTrafficModal({
  open,
  session,
  onClose,
  onSessionUpdate,
  onComplete
}: BuyTrafficModalProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [plan, setPlan] = useState<Plan | null>(null)

  useEffect(() => {
    if (!open) {
      setPlan(null)
      setError('')
      return
    }

    const planId = session.subscribe?.plan_id
    if (!planId) {
      setError('当前账户暂无套餐，请先购买套餐')
      setPlan(null)
      return
    }

    setLoading(true)
    setError('')
    void window.api.panel
      .fetchPlans()
      .then((plans) => {
        const current = plans.find((p) => p.id === planId)
        if (!current) {
          setError('未找到当前套餐，请稍后重试')
          setPlan(null)
          return
        }
        if (current.reset_price == null || current.reset_price <= 0) {
          setError('当前套餐暂不支持单独购买流量')
          setPlan(null)
          return
        }
        setPlan(current)
      })
      .catch((e) => {
        setError(formatUserErrorMessage(e, '加载套餐失败'))
        setPlan(null)
      })
      .finally(() => setLoading(false))
  }, [open, session.subscribe?.plan_id])

  if (!open) return null

  if (loading) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal card" onClick={(e) => e.stopPropagation()}>
          <h3 className="modal-title">购买流量</h3>
          <p className="hint">加载中…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal card" onClick={(e) => e.stopPropagation()}>
          <h3 className="modal-title">购买流量</h3>
          <p className="error">{error}</p>
          <button type="button" className="primary-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    )
  }

  return (
    <PlanPayModal
      open={open && plan != null}
      plan={plan}
      fixedPeriod="reset_price"
      title="购买流量"
      periodLabel="重置流量包"
      doneMessage="购买成功，流量已刷新"
      onClose={onClose}
      onSessionUpdate={onSessionUpdate}
      onDone={onComplete}
    />
  )
}
