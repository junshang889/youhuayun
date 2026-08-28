import { useEffect, useRef, useState } from 'react'
import type { CheckoutResult, Order, PaymentMethod, Plan } from '@shared/types/commerce'
import type { PanelSession } from '@shared/types/panel'
import {
  normalizeCheckoutDisplay,
  resolveCheckoutQrContent,
  shouldShowInlineQr
} from '@shared/utils/payment-display'
import { formatOrderAmount } from '@shared/utils/commerce-display'
import {
  formatPendingOrderConflictMessage,
  getBlockingOrders,
  isPendingOrderConflictError,
  orderStatusLabel
} from '@shared/utils/order-errors'
import { formatUserErrorMessage } from '@shared/utils/error-message'
import { formatCents, planPeriodsForPurchase, PERIOD_LABELS } from '../utils/plan-price'
import { PaymentQrPanel } from './PaymentQrPanel'

export type PayStep = 'period' | 'pay' | 'waiting' | 'done' | 'failed'

export interface PlanPayModalProps {
  open: boolean
  plan: Plan | null
  /** 固定购买周期，如 reset_price 仅购流量 */
  fixedPeriod?: string
  title?: string
  periodLabel?: string
  doneMessage?: string
  onClose: () => void
  onSessionUpdate: (s: PanelSession) => void
  onDone?: () => void
  /** 跳转商城订单列表 */
  onNavigateOrders?: () => void
  /** 继续支付已有待处理订单 */
  onContinueOrder?: (order: Order) => void
}

export function PlanPayModal({
  open,
  plan,
  fixedPeriod,
  title,
  periodLabel,
  doneMessage = '支付成功，订阅已刷新',
  onClose,
  onSessionUpdate,
  onDone,
  onNavigateOrders,
  onContinueOrder
}: PlanPayModalProps) {
  const [payStep, setPayStep] = useState<PayStep>('period')
  const [selectedPeriod, setSelectedPeriod] = useState('')
  const [coupon, setCoupon] = useState('')
  const [couponMsg, setCouponMsg] = useState('')
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null)
  const [blockingOrders, setBlockingOrders] = useState<Order[]>([])
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null)
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null)
  const [payError, setPayError] = useState('')
  const [orderNotice, setOrderNotice] = useState<{ title: string; hint: string } | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const periods = plan ? planPeriodsForPurchase(plan, fixedPeriod) : []
  const singlePeriod = periods.length === 1

  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  useEffect(() => () => stopPoll(), [])

  useEffect(() => {
    if (!open || !plan) return
    stopPoll()
    const available = planPeriodsForPurchase(plan, fixedPeriod)
    const initial =
      fixedPeriod && available.some((p) => p.key === fixedPeriod)
        ? fixedPeriod
        : available[0]?.key ?? ''
    setSelectedPeriod(initial)
    setCoupon('')
    setCouponMsg('')
    setCurrentOrder(null)
    setMethods([])
    setSelectedMethodId(null)
    setCheckout(null)
    setPayError('')
    setOrderNotice(null)
    setBlockingOrders([])
    setPayStep('period')
  }, [open, plan, fixedPeriod])

  const handleClose = () => {
    stopPoll()
    onClose()
  }

  const startPoll = (tradeNo: string) => {
    stopPoll()
    setPayStep('waiting')
    pollRef.current = setInterval(async () => {
      try {
        const status = await window.api.panel.checkOrderStatus(tradeNo)
        if (status === 3 || status === 4) {
          stopPoll()
          const s = await window.api.panel.completePayment(tradeNo)
          onSessionUpdate(s)
          onDone?.()
          setPayStep('done')
        } else if (status === 2) {
          stopPoll()
          setPayStep('failed')
          setPayError('订单已取消')
        }
      } catch {
        /* keep polling */
      }
    }, 2500)
  }

  const onVerifyCoupon = async () => {
    if (!plan || !coupon.trim()) return
    try {
      const res = await window.api.panel.verifyCoupon(coupon.trim(), plan.id)
      setCouponMsg(res.name ? `优惠券有效：${res.name}` : '优惠券有效')
    } catch (e) {
      setCouponMsg(formatUserErrorMessage(e, '优惠券无效'))
    }
  }

  const onCreateOrder = async () => {
    if (!plan || !selectedPeriod) return
    setPayError('')
    setOrderNotice(null)
    setBlockingOrders([])
    try {
      const order = await window.api.panel.createOrder(
        selectedPeriod,
        plan.id,
        coupon.trim() || undefined
      )
      setCurrentOrder(order)
      const pm = await window.api.panel.getPaymentMethods()
      setMethods(pm)
      if (pm.length > 0) setSelectedMethodId(pm[0]!.id)
      setPayStep('pay')
    } catch (e) {
      const msg = formatUserErrorMessage(e, '创建订单失败')
      if (isPendingOrderConflictError(msg)) {
        try {
          const orders = await window.api.panel.fetchOrders()
          const blocking = getBlockingOrders(orders)
          setBlockingOrders(blocking)
          setOrderNotice(formatPendingOrderConflictMessage(blocking))
        } catch {
          setOrderNotice(formatPendingOrderConflictMessage([]))
        }
        return
      }
      setPayError(msg)
    }
  }

  const onCheckout = async () => {
    if (!plan || !currentOrder || selectedMethodId == null) return
    setPayError('')
    try {
      const raw = await window.api.panel.checkoutOrder(
        currentOrder.trade_no,
        String(selectedMethodId)
      )
      const result = normalizeCheckoutDisplay(raw)
      if (result.isSuccess) {
        const s = await window.api.panel.completePayment(currentOrder.trade_no)
        onSessionUpdate(s)
        onDone?.()
        setPayStep('done')
        return
      }

      const method = methods.find((m) => m.id === selectedMethodId)
      const qrContent = resolveCheckoutQrContent(result)
      if (shouldShowInlineQr(result, method) && qrContent) {
        setCheckout({ ...result, qrCode: qrContent })
        startPoll(currentOrder.trade_no)
        return
      }

      if (result.paymentUrl) {
        setCheckout(result)
        try {
          await window.api.app.openExternal(result.paymentUrl)
          startPoll(currentOrder.trade_no)
        } catch (e) {
          setPayError(formatUserErrorMessage(e, '无法打开支付页面'))
        }
        return
      }

      if (result.qrCode) {
        setCheckout(result)
        startPoll(currentOrder.trade_no)
        return
      }
      setPayError('未获取到支付信息，请稍后重试')
    } catch (e) {
      setPayError(formatUserErrorMessage(e, '支付失败'))
    }
  }

  if (!open || !plan) return null

  const modalTitle = title ?? plan.name
  const selectedPeriodInfo = periods.find((p) => p.key === selectedPeriod)

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{modalTitle}</h3>

        {payStep === 'period' && (
          <>
            {singlePeriod && selectedPeriodInfo ? (
              <div className="traffic-pay-summary">
                <p className="label">{periodLabel ?? selectedPeriodInfo.label}</p>
                <p className="order-amount">{formatCents(selectedPeriodInfo.price)}</p>
                <p className="hint">为当前套餐 {plan.name} 购买额外流量</p>
              </div>
            ) : (
              <>
                <p className="label">选择周期</p>
                <div className="period-list">
                  {periods.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className={`period-btn ${selectedPeriod === p.key ? 'active' : ''}`}
                      onClick={() => setSelectedPeriod(p.key)}
                    >
                      <span>{p.label}</span>
                      <span>{formatCents(p.price)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <input
              className="modal-input"
              placeholder="优惠券（可选）"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
            />
            <div className="modal-row">
              <button type="button" className="ghost-btn" onClick={() => void onVerifyCoupon()}>
                验证优惠券
              </button>
              {couponMsg && <span className="hint">{couponMsg}</span>}
            </div>
            {orderNotice && (
              <div className="order-notice">
                <p className="order-notice-title">{orderNotice.title}</p>
                <p className="hint order-notice-hint">{orderNotice.hint}</p>
              </div>
            )}
            {payError && <p className="error order-error-detail">{payError}</p>}
            {blockingOrders.length > 0 && (
              <div className="pending-order-hint">
                {blockingOrders.map((order) => (
                  <div key={order.trade_no} className="pending-order-item">
                    <p className="pending-order-title">
                      {order.plan?.name ?? `套餐 #${order.plan_id ?? '—'}`}
                      <span className={`order-status status-${order.status}`}>
                        {orderStatusLabel(order.status)}
                      </span>
                    </p>
                    <p className="hint pending-order-meta">
                      订单号 {order.trade_no}
                      {order.period ? ` · ${PERIOD_LABELS[order.period] ?? order.period}` : ''}
                    </p>
                    <p className="pending-order-amount">
                      {formatOrderAmount(order, order.plan, order.period)}
                    </p>
                    {order.status === 0 && onContinueOrder && (
                      <button
                        type="button"
                        className="ghost-btn pending-order-action"
                        onClick={() => onContinueOrder(order)}
                      >
                        继续支付此订单
                      </button>
                    )}
                  </div>
                ))}
                {onNavigateOrders && (
                  <button type="button" className="link-btn pending-order-link" onClick={onNavigateOrders}>
                    前往订单页查看全部
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              className="primary-btn"
              disabled={!selectedPeriod}
              onClick={() => void onCreateOrder()}
            >
              下一步
            </button>
          </>
        )}

        {payStep === 'pay' && currentOrder && (
          <>
            <p className="hint">订单号：{currentOrder.trade_no}</p>
            <p className="order-amount">
              应付 {formatOrderAmount(currentOrder, plan, selectedPeriod)}
            </p>
            <p className="label">支付方式</p>
            <div className="method-list">
              {methods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`method-btn ${selectedMethodId === m.id ? 'active' : ''}`}
                  onClick={() => setSelectedMethodId(m.id)}
                >
                  {m.name}
                </button>
              ))}
            </div>
            {payError && <p className="error">{payError}</p>}
            <button
              type="button"
              className="primary-btn"
              disabled={selectedMethodId == null}
              onClick={() => void onCheckout()}
            >
              确认支付
            </button>
          </>
        )}

        {payStep === 'waiting' && (
          <>
            <p className="hint">等待支付完成…</p>
            {checkout?.qrCode ? (
              <PaymentQrPanel
                content={checkout.qrCode}
                methodName={methods.find((m) => m.id === selectedMethodId)?.name}
              />
            ) : checkout?.paymentUrl ? (
              <p className="hint">已在浏览器打开支付页面</p>
            ) : null}
            <button type="button" className="ghost-btn" onClick={() => void onCheckout()}>
              重新获取支付
            </button>
          </>
        )}

        {payStep === 'done' && (
          <>
            <p className="success-msg">{doneMessage}</p>
            <button type="button" className="primary-btn" onClick={handleClose}>
              完成
            </button>
          </>
        )}

        {payStep === 'failed' && (
          <>
            <p className="error">{payError || '支付失败'}</p>
            <button type="button" className="primary-btn" onClick={handleClose}>
              关闭
            </button>
          </>
        )}

        {payStep !== 'done' && payStep !== 'failed' && (
          <button type="button" className="link-btn modal-close" onClick={handleClose}>
            取消
          </button>
        )}
      </div>
    </div>
  )
}

/** 继续支付已有订单（商城订单页用） */
export function OrderRepayModal({
  open,
  order,
  onClose,
  onSessionUpdate
}: {
  open: boolean
  order: Order | null
  onClose: () => void
  onSessionUpdate: (s: PanelSession) => void
}) {
  const [payStep, setPayStep] = useState<PayStep>('pay')
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null)
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null)
  const [payError, setPayError] = useState('')
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  useEffect(() => () => stopPoll(), [])

  useEffect(() => {
    if (!open || !order) return
    stopPoll()
    setCheckout(null)
    setPayError('')
    setPayStep('pay')
    void window.api.panel.getPaymentMethods().then((pm) => {
      setMethods(pm)
      if (pm.length > 0) setSelectedMethodId(pm[0]!.id)
    })
  }, [open, order])

  const handleClose = () => {
    stopPoll()
    onClose()
  }

  const startPoll = (tradeNo: string) => {
    stopPoll()
    setPayStep('waiting')
    pollRef.current = setInterval(async () => {
      try {
        const status = await window.api.panel.checkOrderStatus(tradeNo)
        if (status === 3 || status === 4) {
          stopPoll()
          const s = await window.api.panel.completePayment(tradeNo)
          onSessionUpdate(s)
          setPayStep('done')
        } else if (status === 2) {
          stopPoll()
          setPayStep('failed')
          setPayError('订单已取消')
        }
      } catch {
        /* keep polling */
      }
    }, 2500)
  }

  const onCheckout = async () => {
    if (!order || selectedMethodId == null) return
    setPayError('')
    try {
      const raw = await window.api.panel.checkoutOrder(order.trade_no, String(selectedMethodId))
      const result = normalizeCheckoutDisplay(raw)
      if (result.isSuccess) {
        const s = await window.api.panel.completePayment(order.trade_no)
        onSessionUpdate(s)
        setPayStep('done')
        return
      }

      const method = methods.find((m) => m.id === selectedMethodId)
      const qrContent = resolveCheckoutQrContent(result)
      if (shouldShowInlineQr(result, method) && qrContent) {
        setCheckout({ ...result, qrCode: qrContent })
        startPoll(order.trade_no)
        return
      }

      if (result.paymentUrl) {
        setCheckout(result)
        try {
          await window.api.app.openExternal(result.paymentUrl)
          startPoll(order.trade_no)
        } catch (e) {
          setPayError(formatUserErrorMessage(e, '无法打开支付页面'))
        }
        return
      }

      if (result.qrCode) {
        setCheckout(result)
        startPoll(order.trade_no)
        return
      }
      setPayError('未获取到支付信息，请稍后重试')
    } catch (e) {
      setPayError(formatUserErrorMessage(e, '支付失败'))
    }
  }

  if (!open || !order) return null

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{order.plan?.name ?? '继续支付'}</h3>

        {payStep === 'pay' && (
          <>
            <p className="hint">订单号：{order.trade_no}</p>
            <p className="order-amount">
              应付 {formatOrderAmount(order, order.plan, order.period)}
            </p>
            <p className="label">支付方式</p>
            <div className="method-list">
              {methods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`method-btn ${selectedMethodId === m.id ? 'active' : ''}`}
                  onClick={() => setSelectedMethodId(m.id)}
                >
                  {m.name}
                </button>
              ))}
            </div>
            {payError && <p className="error">{payError}</p>}
            <button
              type="button"
              className="primary-btn"
              disabled={selectedMethodId == null}
              onClick={() => void onCheckout()}
            >
              确认支付
            </button>
          </>
        )}

        {payStep === 'waiting' && (
          <>
            <p className="hint">等待支付完成…</p>
            {checkout?.qrCode ? (
              <PaymentQrPanel
                content={checkout.qrCode}
                methodName={methods.find((m) => m.id === selectedMethodId)?.name}
              />
            ) : checkout?.paymentUrl ? (
              <p className="hint">已在浏览器打开支付页面</p>
            ) : null}
            <button type="button" className="ghost-btn" onClick={() => void onCheckout()}>
              重新获取支付
            </button>
          </>
        )}

        {payStep === 'done' && (
          <>
            <p className="success-msg">支付成功</p>
            <button type="button" className="primary-btn" onClick={handleClose}>
              完成
            </button>
          </>
        )}

        {payStep === 'failed' && (
          <>
            <p className="error">{payError || '支付失败'}</p>
            <button type="button" className="primary-btn" onClick={handleClose}>
              关闭
            </button>
          </>
        )}

        {payStep !== 'done' && payStep !== 'failed' && (
          <button type="button" className="link-btn modal-close" onClick={handleClose}>
            取消
          </button>
        )}
      </div>
    </div>
  )
}

export { PERIOD_LABELS }
