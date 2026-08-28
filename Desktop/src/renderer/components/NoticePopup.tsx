import type { UserNotice } from '@shared/types/panel'
import { sanitizeNoticeHtml } from '../utils/plan-content'

interface NoticePopupProps {
  notice: UserNotice
  onClose: () => void
}

export function NoticePopup({ notice, onClose }: NoticePopupProps) {
  return (
    <div className="modal-backdrop notice-backdrop" onClick={onClose}>
      <div className="notice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notice-modal-head">
          <h3>{notice.title || '公告'}</h3>
          <button type="button" className="notice-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <div
          className="notice-modal-body"
          dangerouslySetInnerHTML={{ __html: sanitizeNoticeHtml(notice.content) }}
        />
        <div className="notice-modal-foot">
          <button type="button" className="primary-btn" onClick={onClose}>
            我知道了
          </button>
        </div>
      </div>
    </div>
  )
}
