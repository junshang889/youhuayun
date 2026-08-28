import type { ReactNode } from 'react'

export type AppTab = 'accelerate' | 'profile'

interface IconSidebarProps {
  tab: AppTab
  onTabChange: (tab: AppTab) => void
  onNoticeClick?: () => void
  noticeEnabled?: boolean
}

function NavIcon({ children }: { children: ReactNode }) {
  return <span className="nav-icon-svg">{children}</span>
}

export function IconSidebar({ tab, onTabChange, onNoticeClick, noticeEnabled }: IconSidebarProps) {
  return (
    <aside className="icon-sidebar">
      <button
        type="button"
        className="icon-nav notify-btn"
        title="公告"
        disabled={!noticeEnabled}
        onClick={onNoticeClick}
      >
        <NavIcon>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </NavIcon>
        <span className="notify-dot" />
      </button>

      <button
        type="button"
        className={`icon-nav ${tab === 'accelerate' ? 'active' : ''}`}
        onClick={() => onTabChange('accelerate')}
      >
        <NavIcon>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 14l9-5-9-5-9 5 9 5z" />
            <path d="M12 14l6.16-3.422a12.083 12.083 0 0 1 .665 6.479A11.952 11.952 0 0 0 12 20.055a11.952 11.952 0 0 0-6.824-2.998 12.078 12.078 0 0 1 .665-6.479L12 14z" />
            <path d="M12 14v7" />
          </svg>
        </NavIcon>
        <span className="icon-nav-label">加速</span>
      </button>

      <button
        type="button"
        className={`icon-nav ${tab === 'profile' ? 'active' : ''}`}
        onClick={() => onTabChange('profile')}
      >
        <NavIcon>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </NavIcon>
        <span className="icon-nav-label">个人中心</span>
      </button>
    </aside>
  )
}
