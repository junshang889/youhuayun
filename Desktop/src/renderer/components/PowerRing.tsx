interface PowerRingProps {
  running: boolean
  busy: boolean
  disabled: boolean
  onToggle: () => void
}

export function PowerRing({ running, busy, disabled, onToggle }: PowerRingProps) {
  return (
    <button
      type="button"
      className={`power-ring ${running ? 'power-ring-on' : ''} ${busy ? 'power-ring-busy' : ''}`}
      disabled={disabled || busy}
      onClick={onToggle}
      aria-label={running ? '断开连接' : '连接'}
    >
      <span className="power-ring-glow" />
      <span className="power-ring-track" />
      <span className="power-ring-core">
        <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 3v6" strokeLinecap="round" />
          <path
            d="M8.5 4.5a8 8 0 1 0 7 0"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </button>
  )
}
