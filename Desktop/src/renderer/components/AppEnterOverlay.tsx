import { useCallback, useEffect, useState } from 'react'
import { LoginProgressBar } from './LoginProgressBar'

interface AppEnterOverlayProps {
  active: boolean
  brandName?: string
}

export function AppEnterOverlay({ active, brandName }: AppEnterOverlayProps) {
  const [mounted, setMounted] = useState(active)

  useEffect(() => {
    if (active) setMounted(true)
  }, [active])

  const handleFinished = useCallback(() => setMounted(false), [])

  if (!mounted) return null

  return (
    <div className={`app-enter-overlay ${active ? '' : 'is-leaving'}`} aria-hidden={!active}>
      <div className="app-enter-card">
        {brandName ? <p className="app-enter-brand">{brandName}</p> : null}
        <p className="app-enter-title">正在进入应用</p>
        <LoginProgressBar
          active={active}
          mode="enter"
          className="app-enter-progress"
          onFinished={handleFinished}
        />
      </div>
    </div>
  )
}
