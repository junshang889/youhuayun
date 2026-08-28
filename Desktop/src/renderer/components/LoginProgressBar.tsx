import { useEffect, useRef, useState } from 'react'

const LOGIN_STAGES: { until: number; label: string }[] = [
  { until: 22, label: '正在连接服务器…' },
  { until: 45, label: '正在验证账号…' },
  { until: 68, label: '正在同步订阅…' },
  { until: 88, label: '正在加载节点…' },
  { until: 100, label: '登录成功…' }
]

const ENTER_STAGES: { until: number; label: string }[] = [
  { until: 55, label: '正在渲染界面…' },
  { until: 100, label: '即将进入…' }
]

const ENTER_FILL_MS = 280

function stageLabel(progress: number, stages: { until: number; label: string }[]): string {
  for (const stage of stages) {
    if (progress < stage.until) return stage.label
  }
  return stages[stages.length - 1]!.label
}

export type LoginProgressMode = 'login' | 'enter'

interface LoginProgressBarProps {
  active: boolean
  failed?: boolean
  mode?: LoginProgressMode
  onFinished?: () => void
  className?: string
}

export function LoginProgressBar({
  active,
  failed = false,
  mode = 'login',
  onFinished,
  className = ''
}: LoginProgressBarProps) {
  const stages = mode === 'enter' ? ENTER_STAGES : LOGIN_STAGES
  const progressCap = mode === 'enter' ? 96 : 92

  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const [label, setLabel] = useState(stages[0]!.label)
  const rafRef = useRef<number | null>(null)
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const progressRef = useRef(0)
  const activeRef = useRef(active)
  const stagesRef = useRef(stages)
  const onFinishedRef = useRef(onFinished)
  const enterStartedRef = useRef(0)

  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    onFinishedRef.current = onFinished
  }, [onFinished])

  useEffect(() => {
    stagesRef.current = stages
    if (active) setLabel(stages[0]!.label)
  }, [stages, active])

  const stopTick = () => {
    if (tickRef.current) {
      clearInterval(tickRef.current)
      tickRef.current = null
    }
  }

  const stopRaf = () => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }

  const applyProgress = (value: number) => {
    progressRef.current = value
    setProgress(value)
    setLabel(stageLabel(value, stagesRef.current))
  }

  const animateTo = (target: number, durationMs: number, onDone?: () => void) => {
    stopRaf()
    const start = progressRef.current
    const delta = target - start
    if (Math.abs(delta) < 0.5) {
      applyProgress(target)
      onDone?.()
      return
    }
    const started = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / durationMs)
      const eased = 1 - (1 - t) ** 3
      applyProgress(start + delta * eased)
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        rafRef.current = null
        onDone?.()
      }
    }
    rafRef.current = requestAnimationFrame(step)
  }

  useEffect(() => {
    if (active) {
      setVisible(true)
      progressRef.current = 0
      setProgress(0)
      setLabel(stagesRef.current[0]!.label)
      stopTick()
      stopRaf()

      if (mode === 'enter') {
        enterStartedRef.current = performance.now()
        const stepEnter = (now: number) => {
          if (!activeRef.current) return
          const elapsed = now - enterStartedRef.current
          const next = Math.min(progressCap, (elapsed / ENTER_FILL_MS) * progressCap)
          applyProgress(next)
          if (next < progressCap) {
            rafRef.current = requestAnimationFrame(stepEnter)
          }
        }
        rafRef.current = requestAnimationFrame(stepEnter)
      } else {
        tickRef.current = setInterval(() => {
          if (!activeRef.current) return
          const current = progressRef.current
          if (current >= progressCap) return
          const step = Math.max(0.35, (progressCap - current) * 0.06)
          applyProgress(Math.min(progressCap, current + step))
        }, 120)
      }

      return () => {
        stopTick()
        stopRaf()
      }
    }

    stopTick()
    stopRaf()
    if (!visible) return

    if (failed) {
      animateTo(0, 220, () => {
        setVisible(false)
        progressRef.current = 0
        setProgress(0)
        onFinishedRef.current?.()
      })
      return
    }

    animateTo(100, mode === 'enter' ? 220 : 420, () => {
      window.setTimeout(() => {
        setVisible(false)
        progressRef.current = 0
        setProgress(0)
        setLabel(stagesRef.current[0]!.label)
        onFinishedRef.current?.()
      }, mode === 'enter' ? 80 : 320)
    })

    return () => {
      stopTick()
      stopRaf()
    }
  }, [active, failed, mode, progressCap, visible])

  if (!visible) return null

  const pct = Math.round(progress)
  const rootClass = ['login-progress', className].filter(Boolean).join(' ')

  return (
    <div className={rootClass} role="status" aria-live="polite" aria-busy={active}>
      <div className="login-progress-head">
        <span className="login-progress-label">{label}</span>
        <span className="login-progress-pct">{pct}%</span>
      </div>
      <div className="login-progress-track">
        <div
          className={`login-progress-fill ${active ? 'is-active' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
