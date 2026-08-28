import { useMemo } from 'react'

interface SpeedChartProps {
  samples: number[]
  running: boolean
}

function formatSpeedLabel(n: number): string {
  if (n < 1024) return `${Math.round(n)} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 ** 2).toFixed(1)} MB`
}

export function SpeedChart({ samples, running }: SpeedChartProps) {
  const max = useMemo(() => Math.max(...samples, 1024), [samples])
  const points = useMemo(() => {
    if (samples.length === 0) return ''
    const w = 100
    const h = 60
    const step = samples.length > 1 ? w / (samples.length - 1) : w
    return samples
      .map((v, i) => {
        const x = i * step
        const y = h - (v / max) * (h - 8) - 4
        return `${x},${y}`
      })
      .join(' ')
  }, [samples, max])

  const areaPoints = useMemo(() => {
    if (!points) return ''
    return `0,60 ${points} 100,60`
  }, [points])

  const current = samples[samples.length - 1] ?? 0

  return (
    <div className="speed-chart">
      <div className="speed-chart-head">
        <span className="speed-current">{formatSpeedLabel(current)}/s</span>
        <span className={`speed-live ${running ? 'live-on' : ''}`}>
          {running ? 'LIVE' : 'IDLE'}
        </span>
      </div>
      <svg viewBox="0 0 100 60" className="speed-chart-svg" preserveAspectRatio="none">
        <defs>
          <linearGradient id="speedFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(0,230,118,0.35)" />
            <stop offset="100%" stopColor="rgba(0,230,118,0)" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((pct) => (
          <line
            key={pct}
            x1="0"
            y1={60 - pct * 0.52}
            x2="100"
            y2={60 - pct * 0.52}
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="0.4"
          />
        ))}
        {areaPoints && <polygon points={areaPoints} fill="url(#speedFill)" />}
        {points && (
          <polyline
            points={points}
            fill="none"
            stroke="#00e676"
            strokeWidth="1.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </svg>
      <div className="speed-axis">
        <span>0</span>
        <span>{formatSpeedLabel(max / 2)}</span>
        <span>{formatSpeedLabel(max)}</span>
      </div>
    </div>
  )
}
