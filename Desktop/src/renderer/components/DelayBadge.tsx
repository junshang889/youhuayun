import { delayToneClass, formatDelayLabel, getDelayTone } from '../utils/delay'

interface DelayBadgeProps {
  delay?: number
  testing?: boolean
  onTest?: () => void
  showTestButton?: boolean
}

export function DelayBadge({ delay, testing = false, onTest, showTestButton = false }: DelayBadgeProps) {
  const tone = getDelayTone(delay, testing)
  const label = formatDelayLabel(delay, testing)

  if (showTestButton && !testing && delay == null && onTest) {
    return (
      <button type="button" className="delay-test-btn" title="测速" onClick={(e) => {
        e.stopPropagation()
        onTest()
      }}>
        ⚡
      </button>
    )
  }

  if (showTestButton && onTest && !testing) {
    return (
      <button
        type="button"
        className={delayToneClass(tone)}
        title="点击重新测速"
        onClick={(e) => {
          e.stopPropagation()
          onTest()
        }}
      >
        {label}
      </button>
    )
  }

  return <span className={delayToneClass(tone)}>{label}</span>
}
