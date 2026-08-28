import { BrowserWindow } from 'electron'

let supportWindow: BrowserWindow | null = null

function createSupportBrowserWindow(
  url: string,
  parent?: BrowserWindow | null
): BrowserWindow {
  const win = new BrowserWindow({
    width: 920,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    title: '在线客服',
    autoHideMenuBar: true,
    show: false,
    parent: parent ?? undefined,
    modal: parent != null,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  })

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show()
  })

  win.on('closed', () => {
    if (supportWindow === win) supportWindow = null
  })

  void win.loadURL(url)
  return win
}

export function openSupportWindow(url: string): void {
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.loadURL(url)
    supportWindow.focus()
    return
  }

  supportWindow = createSupportBrowserWindow(url)
}

export function openSupportModalWindow(url: string, parent: BrowserWindow): void {
  if (supportWindow && !supportWindow.isDestroyed()) {
    supportWindow.loadURL(url)
    supportWindow.focus()
    return
  }

  supportWindow = createSupportBrowserWindow(url, parent)
}
