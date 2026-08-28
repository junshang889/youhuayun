export interface Plan {
  id: number
  group_id: number
  transfer_enable: number
  name: string
  show: number
  sort?: number
  renew: number
  content: string
  month_price?: number
  quarter_price?: number
  half_year_price?: number
  year_price?: number
  two_year_price?: number
  three_year_price?: number
  onetime_price?: number
  reset_price?: number
  reset_traffic_method?: number
  capacity_limit?: number
  speed_limit?: number
  device_limit?: number
}

export interface Order {
  trade_no: string
  status: number
  actual_amount?: number
  total_amount?: number
  balance_amount?: number
  created_at: number
  updated_at?: number
  plan_id?: number
  type?: number
  period?: string
  plan?: Plan
}

export interface PaymentMethod {
  id: number
  name: string
  payment: string
  icon?: string
  handling_fee_fixed?: number
  handling_fee_percent?: number
}

export interface PlanPeriodOption {
  key: string
  label: string
  price: number
}

export interface CheckoutResult {
  isSuccess: boolean
  paymentUrl?: string
  qrCode?: string
}

export interface CouponResult {
  id?: number
  name?: string
  type?: number
  value?: number
}

export interface UserInfo {
  email?: string
  balance?: number
  commission_balance?: number
}
