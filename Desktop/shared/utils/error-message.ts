/** 是否包含中文（已有中文则不再翻译） */
function hasChinese(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
}

/** 剥离 Electron IPC / Axios 等技术前缀 */
export function sanitizeUserErrorMessage(raw: unknown, fallback = '操作失败'): string {
  let message = ''
  if (raw instanceof Error) message = raw.message
  else if (typeof raw === 'string') message = raw
  else message = fallback

  let text = message.trim()
  for (let i = 0; i < 4; i++) {
    const next = text
      .replace(/^Error:\s*/i, '')
      .replace(/Error invoking remote method '[^']+':\s*(?:Error:\s*)?/gi, '')
      .replace(/^AxiosError:\s*/i, '')
      .replace(/^Request failed with status code \d+\s*$/i, '')
      .trim()
    if (next === text) break
    text = next
  }

  return text || fallback
}

interface ErrorRule {
  pattern: RegExp
  message: string
}

/** 英文 / 技术错误 → 中文提示（按优先级匹配） */
const ERROR_RULES: ErrorRule[] = [
  // 登录 / 账号
  {
    pattern:
      /email.*password|password.*email|incorrect.*password|wrong password|invalid password|password.*invalid|invalid credentials|credentials.*invalid|authentication failed|auth failed|login failed/i,
    message: '邮箱或密码错误'
  },
  { pattern: /user not found|account not found|email not found|no such user|unknown user/i, message: '账号不存在' },
  { pattern: /email.*already|already registered|user already exists/i, message: '该邮箱已被注册' },
  { pattern: /email.*invalid|invalid email|must be a valid email/i, message: '邮箱格式不正确' },
  { pattern: /password.*short|password.*least|password.*characters|password too/i, message: '密码长度不符合要求' },
  { pattern: /old password|current password.*incorrect|原密码/i, message: '当前密码错误' },
  { pattern: /unauthorized|401|token.*invalid|token.*expired|auth.*expired/i, message: '登录已失效，请重新登录' },
  { pattern: /forbidden|403|access denied|permission denied/i, message: '没有权限执行此操作' },
  { pattern: /not found|404/i, message: '请求的资源不存在' },
  { pattern: /too many|rate limit|429|频繁/i, message: '操作过于频繁，请稍后再试' },
  // 订单 / 支付
  {
    pattern: /unpaid|pending order|未付款|开通中|duplicate order|已有.*订单/i,
    message: '存在未完成的订单，请先处理后再试'
  },
  { pattern: /coupon|优惠.*无效|invalid coupon/i, message: '优惠券无效或已过期' },
  { pattern: /insufficient|balance|余额不足/i, message: '余额不足' },
  { pattern: /payment|checkout|pay.*fail/i, message: '支付失败，请稍后重试' },
  // 订阅 / 套餐
  { pattern: /subscribe|subscription|expired|到期/i, message: '订阅已过期或无效' },
  { pattern: /traffic|流量.*不足|exhausted/i, message: '流量已用尽' },
  { pattern: /sold out|capacity|售罄/i, message: '套餐已售罄' },
  // 网络 / 系统
  { pattern: /ECONNREFUSED|connection refused|connect refused/i, message: '无法连接服务器，请检查网络或 API 地址' },
  { pattern: /ENOTFOUND|getaddrinfo|DNS|could not resolve|name not resolved/i, message: '无法解析服务器地址，请检查 API 配置' },
  { pattern: /ETIMEDOUT|ESOCKETTIMEDOUT|timeout|timed out|超时/i, message: '请求超时，请检查网络连接' },
  { pattern: /ECONNRESET|connection reset|socket hang up/i, message: '网络连接中断，请稍后重试' },
  { pattern: /ERR_NETWORK|network error|network request failed|failed to fetch/i, message: '网络异常，请检查网络连接' },
  { pattern: /SSL|CERT|certificate|tls|handshake/i, message: '安全连接失败，请检查系统时间或 API 地址' },
  { pattern: /500|internal server|server error|bad gateway|502|503|service unavailable/i, message: '服务器繁忙，请稍后重试' },
  { pattern: /422|validation|invalid argument|bad request|400/i, message: '请求参数有误，请检查后重试' },
  // Laravel / 表单验证
  { pattern: /the email field is required/i, message: '请输入邮箱' },
  { pattern: /the password field is required/i, message: '请输入密码' },
  { pattern: /field is required/i, message: '请填写完整信息' }
]

const STATUS_MESSAGES: Record<number, string> = {
  400: '请求参数有误',
  401: '邮箱或密码错误',
  403: '没有权限执行此操作',
  404: '请求的资源不存在',
  422: '提交的信息有误',
  429: '操作过于频繁，请稍后再试',
  500: '服务器繁忙，请稍后重试',
  502: '服务器网关错误，请稍后重试',
  503: '服务暂不可用，请稍后重试'
}

function matchStatusCode(text: string): string | undefined {
  const m = text.match(/(?:status code|status|code)\s*[:\s]?\s*(\d{3})/i) ?? text.match(/\b([45]\d{2})\b/)
  if (!m) return undefined
  const code = Number(m[1])
  return STATUS_MESSAGES[code]
}

/** 将英文错误映射为中文；已是中文则原样返回 */
export function localizeUserErrorMessage(text: string, fallback = '操作失败'): string {
  const trimmed = text.trim()
  if (!trimmed) return fallback
  if (hasChinese(trimmed)) return trimmed

  const byStatus = matchStatusCode(trimmed)
  if (byStatus) return byStatus

  const lower = trimmed.toLowerCase()
  for (const rule of ERROR_RULES) {
    if (rule.pattern.test(lower) || rule.pattern.test(trimmed)) {
      return rule.message
    }
  }

  // 过长的英文堆栈 / 调试信息不直接展示
  if (/^[a-z0-9_.-]+$/i.test(trimmed) && trimmed.length <= 32) {
    return fallback
  }
  if (trimmed.length > 120 || /\bat\s+\S+/.test(trimmed)) {
    return fallback
  }

  return trimmed
}

/** 清理技术前缀并本地化为中文（UI 层统一使用） */
export function formatUserErrorMessage(raw: unknown, fallback = '操作失败'): string {
  const sanitized = sanitizeUserErrorMessage(raw, fallback)
  return localizeUserErrorMessage(sanitized, fallback)
}

/** 从 Axios / 网络异常提取可读信息并本地化 */
export function formatNetworkError(err: unknown, fallback = '网络异常，请稍后重试'): string {
  const ax = err as {
    response?: { status?: number; data?: { message?: string; errors?: unknown } }
    code?: string
    message?: string
  }

  const dataMsg = ax.response?.data?.message
  if (typeof dataMsg === 'string' && dataMsg.trim()) {
    return formatUserErrorMessage(dataMsg, fallback)
  }

  const errors = ax.response?.data?.errors
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors as Record<string, unknown>)[0]
    const val = Array.isArray(first) ? first[0] : first
    if (val) return formatUserErrorMessage(String(val), fallback)
  }

  const status = ax.response?.status
  if (status && STATUS_MESSAGES[status]) {
    return STATUS_MESSAGES[status]!
  }

  if (ax.code) {
    return formatUserErrorMessage(ax.code, fallback)
  }

  if (err instanceof Error) {
    return formatUserErrorMessage(err.message, fallback)
  }

  return fallback
}
