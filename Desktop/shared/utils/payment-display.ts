import type { CheckoutResult, PaymentMethod } from '@shared/types/commerce'
import { shouldTreatPaymentContentAsQr } from './external-url'

/** 是否为支付宝相关 URL（可生成二维码扫码） */
export function isAlipayPayUrl(url: string): boolean {
  const t = url.trim()
  if (!t) return false
  return /alipay\.com|alipays?:\/\//i.test(t)
}

export function isWechatPayUrl(url: string): boolean {
  const t = url.trim()
  if (!t) return false
  return /weixin:\/\/|wxp:\/\/|wx\.tenpay\.com|pay\.weixin\.qq\.com|wechatpay/i.test(t)
}

export function isAlipayPaymentMethod(method?: PaymentMethod | null): boolean {
  if (!method) return false
  const label = `${method.name} ${method.payment}`.toLowerCase()
  return label.includes('支付宝') || label.includes('alipay')
}

export function isWechatPaymentMethod(method?: PaymentMethod | null): boolean {
  if (!method) return false
  const label = `${method.name} ${method.payment}`.toLowerCase()
  return label.includes('微信') || label.includes('wechat') || label.includes('weixin')
}

/** 是否为可直接展示的图片（base64） */
export function isPaymentQrImage(content: string): boolean {
  return /^data:image\//i.test(content.trim())
}

/** 规范化 checkout 结果：将应扫码的内容从 paymentUrl 移至 qrCode */
export function normalizeCheckoutDisplay(result: CheckoutResult): CheckoutResult {
  const qr = result.qrCode?.trim()
  if (qr) return { ...result, qrCode: qr }

  const url = result.paymentUrl?.trim()
  if (!url) return result

  if (shouldTreatPaymentContentAsQr(url) || isAlipayPayUrl(url) || isWechatPayUrl(url)) {
    return { ...result, paymentUrl: undefined, qrCode: url }
  }

  return { ...result, paymentUrl: url }
}

/** 从 checkout 结果解析应展示的二维码内容 */
export function resolveCheckoutQrContent(result: CheckoutResult): string | undefined {
  const normalized = normalizeCheckoutDisplay(result)
  const qr = normalized.qrCode?.trim()
  if (qr) return qr

  const url = normalized.paymentUrl?.trim()
  if (!url) return undefined
  if (isAlipayPayUrl(url) || isWechatPayUrl(url)) return url
  return undefined
}

/** 是否应在应用内展示二维码（而非跳转浏览器） */
export function shouldShowInlineQr(
  result: CheckoutResult,
  method?: PaymentMethod | null
): boolean {
  if (resolveCheckoutQrContent(result)) return true
  const url = result.paymentUrl?.trim()
  if (!url) return false
  if (isAlipayPaymentMethod(method) && isAlipayPayUrl(url)) return true
  if (isWechatPaymentMethod(method) && isWechatPayUrl(url)) return true
  return shouldTreatPaymentContentAsQr(url)
}
