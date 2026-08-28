import { useCallback, useEffect, useRef, useState } from 'react'

interface SupportModalProps {
  open: boolean
  url: string | null
  loading: boolean
  error: string | null
  onClose: () => void
  onOpenExternal: () => void
  onOpenModalWindow: () => void
}

type WebviewLoadState = 'idle' | 'loading' | 'ready' | 'failed'

type SupportWebview = HTMLElement & {
  loadURL: (url: string) => void
  stop: () => void
  getURL: () => string
  reload: () => void
}

interface WebviewFailLoadEvent extends Event {
  errorCode: number
  errorDescription: string
  validatedURL: string
  isMainFrame: boolean
}

const SUPPORT_PARTITION = 'persist:support'
const LOAD_TIMEOUT_MS = 25_000

export function SupportModal({
  open,
  url,
  loading,
  error,
  onClose,
  onOpenExternal,
  onOpenModalWindow
}: SupportModalProps) {
  const webviewRef = useRef<SupportWebview | null>(null)
  const [webviewEl, setWebviewEl] = useState<SupportWebview | null>(null)
  const [webviewState, setWebviewState] = useState<WebviewLoadState>('idle')
  const [webviewError, setWebviewError] = useState<string | null>(null)

  const bindWebviewRef = useCallback((node: SupportWebview | null) => {
    webviewRef.current = node
    setWebviewEl(node)
  }, [])

  useEffect(() => {
    if (!open || loading || error || !url || !webviewEl) {
      if (!open || loading || error || !url) {
        setWebviewState('idle')
        setWebviewError(null)
      }
      return
    }

    const el = webviewEl

    setWebviewState('loading')
    setWebviewError(null)

    const onDomReady = () => {
      setWebviewState((state) => (state === 'failed' ? state : 'ready'))
    }

    const onFail = (event: Event) => {
      const detail = event as WebviewFailLoadEvent
      if (detail.isMainFrame === false) return
      setWebviewState('failed')
      setWebviewError(
        detail.errorDescription?.trim() ||
          `页面加载失败（错误码 ${detail.errorCode}）`
      )
    }

    const onStopLoading = () => {
      setWebviewState((state) => (state === 'loading' ? 'ready' : state))
    }

    const onNewWindow = (event: Event & { url?: string; preventDefault?: () => void }) => {
      event.preventDefault?.()
      if (event.url?.startsWith('http')) {
        void window.api.app.openExternal(event.url)
      }
    }

    el.addEventListener('dom-ready', onDomReady)
    el.addEventListener('did-fail-load', onFail)
    el.addEventListener('did-stop-loading', onStopLoading)
    el.addEventListener('new-window', onNewWindow as EventListener)

    try {
      if (el.getURL() !== url) {
        el.loadURL(url)
      } else {
        el.reload()
      }
    } catch {
      el.setAttribute('src', url)
    }

    const timeoutId = window.setTimeout(() => {
      setWebviewState((state) => {
        if (state !== 'loading') return state
        setWebviewError('客服页面加载超时，请尝试独立窗口或浏览器打开')
        return 'failed'
      })
    }, LOAD_TIMEOUT_MS)

    return () => {
      window.clearTimeout(timeoutId)
      el.removeEventListener('dom-ready', onDomReady)
      el.removeEventListener('did-fail-load', onFail)
      el.removeEventListener('did-stop-loading', onStopLoading)
      el.removeEventListener('new-window', onNewWindow as EventListener)
      try {
        el.stop()
      } catch {
        /* ignore */
      }
    }
  }, [open, loading, error, url, webviewEl])

  if (!open) return null

  const showWebview = !loading && !error && !!url
  const showWebviewFallback = showWebview && webviewState === 'failed'

  return (
    <div className="modal-backdrop support-backdrop" onClick={onClose}>
      <div className="support-modal" onClick={(e) => e.stopPropagation()}>
        <header className="support-modal-head">
          <div>
            <h3>在线客服</h3>
            <p className="support-modal-sub">有问题可直接咨询客服</p>
          </div>
          <div className="support-modal-actions">
            {url && (
              <button type="button" className="support-external-btn" onClick={onOpenExternal}>
                浏览器打开
              </button>
            )}
            <button type="button" className="notice-close" onClick={onClose} aria-label="关闭">
              ×
            </button>
          </div>
        </header>
        <div className="support-modal-body">
          {loading && <p className="support-modal-status">正在连接客服…</p>}
          {!loading && error && (
            <div className="support-modal-fallback">
              <p className="error">{error}</p>
              {url && (
                <button type="button" className="primary-btn" onClick={onOpenExternal}>
                  在浏览器中打开
                </button>
              )}
            </div>
          )}
          {showWebview && (
            <>
              {webviewState === 'loading' && (
                <p className="support-modal-status support-modal-status-overlay">
                  正在加载客服页面…
                </p>
              )}
              {showWebviewFallback && (
                <div className="support-modal-fallback support-modal-fallback-overlay">
                  <p className="error">{webviewError ?? '客服页面无法嵌入显示'}</p>
                  <div className="support-modal-fallback-actions">
                    <button type="button" className="primary-btn" onClick={onOpenModalWindow}>
                      独立窗口打开
                    </button>
                    <button type="button" className="support-external-btn" onClick={onOpenExternal}>
                      浏览器打开
                    </button>
                  </div>
                </div>
              )}
              <webview
                ref={bindWebviewRef}
                className="support-webview"
                partition={SUPPORT_PARTITION}
                allowpopups="true"
                webpreferences="contextIsolation=no, javascript=yes, sandbox=no"
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
