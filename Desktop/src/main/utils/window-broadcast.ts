import { BrowserWindow } from 'electron'

/** 窗口关闭后 Core 仍可能推送事件，须避免向已销毁的 webContents 发送 */
export function safeSendToWindow(win: BrowserWindow | null | undefined, channel: string, data: unknown): void {
  if (!win || win.isDestroyed()) return
  const contents = win.webContents
  if (contents.isDestroyed()) return
  try {
    contents.send(channel, data)
  } catch {
    /* 发送过程中窗口被关闭 */
  }
}

export function safeBroadcast(channel: string, data: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    safeSendToWindow(win, channel, data)
  }
}
