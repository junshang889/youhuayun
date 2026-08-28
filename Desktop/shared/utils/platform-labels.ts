export type AppPlatform = 'win32' | 'darwin' | 'linux' | string

export function isMacPlatform(platform: AppPlatform): boolean {
  return platform === 'darwin'
}

export function isWindowsPlatform(platform: AppPlatform): boolean {
  return platform === 'win32'
}

/** TUN 组件未就绪时的状态文案 */
export function tunAdminNotReadyLabel(platform: AppPlatform): string {
  if (isWindowsPlatform(platform)) return '组件未就绪，请完成 UAC 安装'
  if (isMacPlatform(platform)) return '组件未就绪，请完成管理员授权'
  return '组件未就绪，请完成管理员授权'
}

/** TUN 安装对话框说明 */
export function tunInstallDescription(platform: AppPlatform): string {
  if (isWindowsPlatform(platform)) {
    return '开启 TUN 模式将通过虚拟网卡接管系统流量。首次使用需要安装虚拟网卡组件并获取管理员权限，系统将弹出 UAC 确认框，请点击「是」以继续。'
  }
  if (isMacPlatform(platform)) {
    return '开启 TUN 模式将通过虚拟网卡接管系统流量。首次使用需要管理员权限以创建 TUN 设备，系统将弹出密码确认框，请输入登录密码并点击「好」以继续。'
  }
  return '开启 TUN 模式将通过虚拟网卡接管系统流量。首次使用需要管理员权限，请按系统提示完成授权。'
}
