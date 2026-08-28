import { useCallback, useEffect, useState } from 'react'

import type { Order, Plan } from '@shared/types/commerce'

import type { PanelSession } from '@shared/types/panel'



import { parsePlanContent } from './utils/plan-content'

import { formatCents, planDisplayPrice, planPurchasePeriods } from './utils/plan-price'

import { formatOrderAmount } from '@shared/utils/commerce-display'
import { formatUserErrorMessage } from '@shared/utils/error-message'

import { OrderRepayModal, PERIOD_LABELS, PlanPayModal } from './components/PlanPayModal'



type ShopTab = 'plans' | 'orders'



function orderStatusText(status: number): string {

  return ({ 0: '待支付', 1: '开通中', 2: '已取消', 3: '已完成', 4: '已折抵' }[status] ?? `状态 ${status}`)

}



interface ShopPageProps {
  session: PanelSession
  busy: boolean
  onSessionUpdate: (s: PanelSession) => void
  /** 嵌入个人中心时隐藏顶部标题 */
  embedded?: boolean
}

export function ShopPage({ session, busy, onSessionUpdate, embedded = false }: ShopPageProps) {

  const [tab, setTab] = useState<ShopTab>('plans')

  const [plans, setPlans] = useState<Plan[]>([])

  const [orders, setOrders] = useState<Order[]>([])

  const [loading, setLoading] = useState(false)

  const [error, setError] = useState('')

  const [balance, setBalance] = useState<number | null>(null)



  const [payOpen, setPayOpen] = useState(false)

  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  const [fixedPeriod, setFixedPeriod] = useState<string | undefined>(undefined)



  const [repayOpen, setRepayOpen] = useState(false)

  const [repayOrder, setRepayOrder] = useState<Order | null>(null)



  const loadPlans = useCallback(async () => {

    setLoading(true)

    setError('')

    try {

      const [list, info] = await Promise.all([

        window.api.panel.fetchPlans(),

        window.api.panel.getUserInfo().catch(() => ({ balance: undefined }))

      ])

      setPlans(list)

      setBalance(info.balance ?? null)

    } catch (e) {

      setError(formatUserErrorMessage(e, '加载套餐失败'))

    } finally {

      setLoading(false)

    }

  }, [])



  const loadOrders = useCallback(async () => {

    setLoading(true)

    setError('')

    try {

      const list = await window.api.panel.fetchOrders()

      setOrders(list)

    } catch (e) {

      setError(formatUserErrorMessage(e, '加载订单失败'))

    } finally {

      setLoading(false)

    }

  }, [])



  useEffect(() => {

    if (!session.isLoggedIn) return

    if (tab === 'plans') void loadPlans()

    else void loadOrders()

  }, [session.isLoggedIn, tab, loadPlans, loadOrders])



  const openPay = (plan: Plan, preferredPeriod?: string) => {

    setSelectedPlan(plan)

    setFixedPeriod(preferredPeriod)

    setPayOpen(true)

  }



  if (!session.isLoggedIn) {

    return (

      <>

        <header className="header">

          <h2>商城</h2>

        </header>

        <div className="card empty-card">

          <p className="hint">请先在「账户」页登录后购买套餐</p>

        </div>

      </>

    )

  }



  return (
    <>
      {!embedded && (
        <header className="header">
          <h2>商城</h2>
          {balance != null && <span className="badge">余额 {formatCents(balance)}</span>}
        </header>
      )}

      {embedded && balance != null && (
        <p className="shop-balance-hint">账户余额 {formatCents(balance)}</p>
      )}

      <div className="shop-tabs">

        <button type="button" className={`shop-tab ${tab === 'plans' ? 'active' : ''}`} onClick={() => setTab('plans')}>

          套餐

        </button>

        <button type="button" className={`shop-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>

          订单

        </button>

      </div>



      {error && <p className="error">{error}</p>}

      {loading && <p className="hint">加载中…</p>}



      {tab === 'plans' && !loading && (

        <div className="plan-grid">

          {plans.map((plan) => {

            const soldOut = plan.capacity_limit === 0

            const periods = planPurchasePeriods(plan).filter((p) => p.key !== 'reset_price')

            const displayPrice = planDisplayPrice(plan)

            const features = parsePlanContent(plan.content)

            const canBuyReset = plan.reset_price != null && plan.reset_price > 0

            return (

              <article key={plan.id} className={`card plan-card ${soldOut ? 'plan-soldout' : ''}`}>

                <h3 className="plan-name">{plan.name}</h3>

                <p className="plan-price">

                  {displayPrice ? formatCents(displayPrice.price) : '—'}

                  {displayPrice && <span className="plan-price-unit"> / {displayPrice.label}</span>}

                </p>

                <p className="hint plan-traffic">

                  流量 {plan.transfer_enable > 0 ? `${plan.transfer_enable} GB` : '不限'}

                </p>

                {features.length > 0 && (

                  <ul className="plan-features">

                    {features.slice(0, 5).map((f) => (

                      <li key={f}>{f}</li>

                    ))}

                  </ul>

                )}

                <div className="plan-card-actions">

                  <button

                    type="button"

                    className="primary-btn plan-buy"

                    disabled={soldOut || busy || periods.length === 0}

                    onClick={() => openPay(plan)}

                  >

                    {soldOut ? '已售罄' : '购买'}

                  </button>

                  {canBuyReset && (

                    <button

                      type="button"

                      className="ghost-btn plan-buy-reset"

                      disabled={soldOut || busy}

                      onClick={() => openPay(plan, 'reset_price')}

                    >

                      购流量

                    </button>

                  )}

                </div>

              </article>

            )

          })}

          {plans.length === 0 && !loading && <p className="hint">暂无可用套餐</p>}

        </div>

      )}



      {tab === 'orders' && !loading && (

        <div className="orders-list">

          {orders.map((order) => (

            <article key={order.trade_no} className="card order-card">

              <div className="order-head">

                <span className="order-no">{order.trade_no}</span>

                <span className={`order-status status-${order.status}`}>{orderStatusText(order.status)}</span>

              </div>

              <p className="hint">

                {order.plan?.name ?? `套餐 #${order.plan_id}`}

                {order.period ? ` · ${PERIOD_LABELS[order.period] ?? order.period}` : ''}

              </p>

              <p className="order-amount">

                {formatOrderAmount(order, order.plan, order.period)}

              </p>

              <div className="order-actions">

                {order.status === 0 && (

                  <>

                    <button

                      type="button"

                      className="ghost-btn"

                      onClick={() => {

                        setRepayOrder(order)

                        setRepayOpen(true)

                      }}

                    >

                      继续支付

                    </button>

                    <button

                      type="button"

                      className="ghost-btn danger"

                      onClick={async () => {

                        await window.api.panel.cancelOrder(order.trade_no)

                        void loadOrders()

                      }}

                    >

                      取消

                    </button>

                  </>

                )}

              </div>

            </article>

          ))}

          {orders.length === 0 && !loading && <p className="hint">暂无订单</p>}

        </div>

      )}



      <PlanPayModal

        open={payOpen}

        plan={selectedPlan}

        fixedPeriod={fixedPeriod}

        onClose={() => setPayOpen(false)}

        onSessionUpdate={onSessionUpdate}

        onDone={() => {

          if (tab === 'plans') void loadPlans()

        }}

        onNavigateOrders={() => {

          setPayOpen(false)

          setTab('orders')

        }}

        onContinueOrder={(order) => {

          setPayOpen(false)

          setRepayOrder(order)

          setRepayOpen(true)

        }}

      />



      <OrderRepayModal

        open={repayOpen}

        order={repayOrder}

        onClose={() => setRepayOpen(false)}

        onSessionUpdate={(s) => {

          onSessionUpdate(s)

          void loadOrders()

        }}

      />

    </>

  )

}


