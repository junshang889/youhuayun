import { useEffect, useRef, useState } from 'react'
import type { ProxyNode } from '@shared/types/panel'
import { DelayBadge } from './DelayBadge'
import { flagEmoji, shortNodeRegionLabel } from '../utils/region'
import { toDisplayDelay } from '../utils/delay'

interface NodeSelectorProps {
  nodes: ProxyNode[]
  selectedName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (name: string) => void
  onDelayTest: () => void
  delayTesting: boolean
  canTest: boolean
}

export function NodeSelector({
  nodes,
  selectedName,
  open,
  onOpenChange,
  onSelect,
  onDelayTest,
  delayTesting,
  canTest
}: NodeSelectorProps) {
  const ref = useRef<HTMLDivElement>(null)
  const selected = nodes.find((n) => n.name === selectedName) ?? nodes.find((n) => n.selected)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOpenChange(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open, onOpenChange])

  return (
    <div className="node-selector" ref={ref}>
      <div className="node-selector-row">
        <button
          type="button"
          className={`node-selector-trigger ${open ? 'open' : ''}`}
          onClick={() => onOpenChange(!open)}
        >
          <span className="node-globe">{selected ? flagEmoji(selected.name) : '🌐'}</span>
          <span className="node-selector-text" title={selected?.name ?? '请选择节点'}>
            {selected ? shortNodeRegionLabel(selected.name) : '请选择节点'}
          </span>
          {selected?.delay != null && selected.delay >= 0 && (
            <span className="node-selector-delay">{toDisplayDelay(selected.delay)}ms</span>
          )}
          <span className="node-selector-chevron">{open ? '▲' : '▼'}</span>
        </button>
        <button
          type="button"
          className="delay-lightning-btn"
          title="延迟测试"
          disabled={!canTest || delayTesting}
          onClick={(e) => {
            e.stopPropagation()
            onDelayTest()
          }}
        >
          ⚡
        </button>
      </div>

      {open && (
        <ul className="node-dropdown">
          {nodes.length === 0 ? (
            <li className="node-dropdown-empty">暂无节点，请先登录并更新订阅</li>
          ) : (
            nodes.map((n) => (
              <li key={n.name}>
                <button
                  type="button"
                  className={`node-dropdown-item ${n.name === selectedName || n.selected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelect(n.name)
                    onOpenChange(false)
                  }}
                >
                  <span className="node-globe">{flagEmoji(n.name)}</span>
                  <span className="node-dropdown-name" title={n.name}>
                    {shortNodeRegionLabel(n.name)}
                  </span>
                  <DelayBadge delay={n.delay} testing={delayTesting} />
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
