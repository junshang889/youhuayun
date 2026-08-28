export interface GuestConfig {
  emailWhitelistSuffix: string[]
  isEmailVerify: boolean
  isInviteForce: boolean
  logoUrl?: string
}

function parseBool(v: unknown): boolean {
  if (typeof v === 'number') return v === 1
  if (typeof v === 'boolean') return v
  if (typeof v === 'string') {
    const n = v.trim().toLowerCase()
    return n === '1' || n === 'true'
  }
  return false
}

export function parseGuestConfig(raw: Record<string, unknown> | null | undefined): GuestConfig {
  if (!raw) {
    return { emailWhitelistSuffix: [], isEmailVerify: false, isInviteForce: false }
  }

  const suffixData = raw.email_whitelist_suffix
  const emailWhitelistSuffix = Array.isArray(suffixData)
    ? suffixData.map((e) => String(e).trim()).filter(Boolean)
    : []

  const logoRaw = raw.logo_url ?? raw.logo
  const logoUrl = typeof logoRaw === 'string' ? logoRaw.trim() || undefined : undefined

  return {
    emailWhitelistSuffix,
    isEmailVerify: parseBool(raw.is_email_verify ?? raw.isEmailVerify),
    isInviteForce: parseBool(raw.is_invite_force ?? raw.isInviteForce),
    logoUrl
  }
}

export const EMPTY_GUEST_CONFIG: GuestConfig = {
  emailWhitelistSuffix: [],
  isEmailVerify: false,
  isInviteForce: false
}
