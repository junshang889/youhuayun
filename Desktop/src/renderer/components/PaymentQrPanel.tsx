import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { isPaymentQrImage } from '@shared/utils/payment-display'

interface PaymentQrPanelProps {
  content: string
  methodName?: string
}

export function PaymentQrPanel({ content, methodName }: PaymentQrPanelProps) {
  const [dataUrl, setDataUrl] = useState('')
  const [error, setError] = useState('')
  const trimmed = content.trim()

  useEffect(() => {
    let cancelled = false
    setError('')
    setDataUrl('')

    if (isPaymentQrImage(trimmed)) {
      setDataUrl(trimmed)
      return () => {
        cancelled = true
      }
    }

    void QRCode.toDataURL(trimmed, { width: 220, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : '二维码生成失败')
        }
      })
    return () => {
      cancelled = true
    }
  }, [trimmed])

  const hint =
    methodName?.includes('微信') || /weixin|wxp|wechat/i.test(trimmed)
      ? '请使用微信扫一扫'
      : methodName?.includes('支付宝') || /alipay/i.test(trimmed)
        ? '请使用支付宝扫一扫'
        : '请使用手机扫码支付'

  return (
    <div className="qr-box">
      <p className="hint">{hint}</p>
      {dataUrl ? (
        <img src={dataUrl} alt="支付二维码" className="qr-image" width={220} height={220} />
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <p className="hint">二维码生成中…</p>
      )}
    </div>
  )
}
