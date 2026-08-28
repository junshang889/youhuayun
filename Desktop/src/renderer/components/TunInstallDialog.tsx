import type { AppPlatform } from '@shared/utils/platform-labels'
import { tunAdminNotReadyLabel, tunInstallDescription } from '@shared/utils/platform-labels'

interface TunInstallDialogProps {
  open: boolean
  busy: boolean
  platform: AppPlatform
  onConfirm: () => void
  onCancel: () => void
}

export function TunInstallDialog({
  open,
  busy,
  platform,
  onConfirm,
  onCancel
}: TunInstallDialogProps) {
  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onCancel}>
      <div className="modal card tun-install-dialog" onClick={(e) => e.stopPropagation()}>
        <h3 className="tun-install-title">安装虚拟网卡</h3>
        <p className="tun-install-desc">{tunInstallDescription(platform)}</p>
        <div className="tun-install-actions">
          <button type="button" className="ghost-btn" disabled={busy} onClick={onCancel}>
            取消
          </button>
          <button type="button" className="primary-btn" disabled={busy} onClick={onConfirm}>
            {busy ? '安装中…' : '继续安装'}
          </button>
        </div>
      </div>
    </div>
  )
}
