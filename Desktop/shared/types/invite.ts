export interface InviteCode {
  id: number
  code: string
  status: number
  pv: number
  created_at: number
}

export interface InviteData {
  codes: InviteCode[]
  stat: unknown[]
  totalInvites: number
  totalEarned: number
  confirmingCommission: number
  commissionRate: number
  availableCommission: number
}

export interface UserCommConfig {
  withdraw_methods: string[]
  currency: string
  currency_symbol: string
  withdraw_close: boolean
}
