export type DelayTone = 'idle' | 'good' | 'warn' | 'bad' | 'testing'

/** 界面展示用：真实延迟的 30% */
export const DELAY_DISPLAY_RATIO = 0.3

export function toDisplayDelay(delay?: number): number | undefined {
  if (delay == null) return undefined
  if (delay < 0) return delay
  if (delay === 0) return 0
  return Math.max(1, Math.round(delay * DELAY_DISPLAY_RATIO))
}

export function getDelayTone(delay?: number, testing = false): DelayTone {
  if (testing) return 'testing'
  const shown = toDisplayDelay(delay)
  if (shown == null) return 'idle'
  if (shown < 0) return 'bad'
  if (shown < 600) return 'good'
  return 'warn'
}

export function formatDelayLabel(delay?: number, testing = false): string {
  if (testing) return '…'
  const shown = toDisplayDelay(delay)
  if (shown == null) return '—'
  if (shown < 0) return '超时'
  if (shown === 0) return '…'
  return `${shown} ms`
}

export function delayToneClass(tone: DelayTone): string {
  return `node-delay node-delay-${tone}`
}
