import { regionFromNode } from '../utils/region'

interface WorldMapProps {
  selectedNode?: string
  nodes: { name: string; selected?: boolean }[]
}

export function WorldMap({ selectedNode, nodes }: WorldMapProps) {
  const active = selectedNode ?? nodes.find((n) => n.selected)?.name
  const target = active ? regionFromNode(active) : null

  const dots = [
    [18, 38], [22, 44], [32, 62], [48, 36], [52, 38], [62, 48], [72, 50],
    [78, 54], [81, 47], [84, 40], [86, 42], [88, 68]
  ]

  return (
    <div className="world-map">
      <svg viewBox="0 0 100 72" className="world-map-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(79,195,247,0.15)" />
            <stop offset="100%" stopColor="rgba(79,195,247,0)" />
          </radialGradient>
          <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4fc3f7" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#00e676" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#4fc3f7" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        <ellipse cx="50" cy="36" rx="46" ry="30" fill="url(#mapGlow)" />

        {/* stylized continent dots */}
        {dots.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.2" fill="rgba(255,255,255,0.12)" />
        ))}

        {/* grid atmosphere */}
        {[20, 35, 50, 65, 80].map((x) => (
          <line
            key={`v${x}`}
            x1={x}
            y1="8"
            x2={x}
            y2="64"
            stroke="rgba(255,255,255,0.03)"
            strokeWidth="0.3"
          />
        ))}

        {target && (
          <>
            <path
              d={`M 50 58 Q ${(50 + target.x) / 2} ${Math.min(target.y, 50) - 8} ${target.x} ${target.y}`}
              fill="none"
              stroke="url(#arcGrad)"
              strokeWidth="0.8"
              strokeDasharray="2 1.5"
              className="map-arc"
            />
            <circle cx={target.x} cy={target.y} r="3.5" fill="rgba(0,230,118,0.25)" className="map-pulse" />
            <circle cx={target.x} cy={target.y} r="1.8" fill="#00e676" />
          </>
        )}

        {/* user location */}
        <circle cx="50" cy="58" r="2.2" fill="#4fc3f7" />
        <circle cx="50" cy="58" r="4.5" fill="rgba(79,195,247,0.2)" />
      </svg>
      {target && (
        <div className="world-map-label">
          <span>{target.flag}</span>
          <span>{target.code}</span>
          {active && <span className="world-map-node">{active}</span>}
        </div>
      )}
    </div>
  )
}
