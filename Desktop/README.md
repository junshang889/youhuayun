# Proxy Desktop（Electron）

Electron 桌面客户端，与 `../Clients`（Flutter）并列开发。

## 快速开始

```powershell
cd C:\Users\Administrator\Desktop\kkk\Desktop
npm install
npm run dev
```

## 目录说明

| 路径 | 说明 |
|------|------|
| `src/main/` | 主进程、CoreService |
| `src/preload/` | Preload 脚本 |
| `src/renderer/` | React UI |
| `shared/` | Main / Renderer 共享类型 |
| `resources/core/` | Go Core 二进制（需从 Clients 复制） |
| `android/` | **Kotlin 安卓客户端**（逻辑对齐 Electron，复用 Clients Core/VPN） |
| `scripts/copy-core.ps1` | 一键编译并复制 Core |

## 复制 Core

```powershell
.\scripts\copy-core.ps1
```

## 开发文档

- [项目总文档（配置 / 打包 / 开发）](../文档.md)
- [完整打包流程](./docs/打包流程.md)
- [Electron重写开发指南](../Clients/docs/Electron重写开发指南.md)
- [跨语言重写开发指南](../Clients/docs/跨语言重写开发指南.md)
