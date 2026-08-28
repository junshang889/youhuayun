#!/usr/bin/env bash
# Mac 开发环境修复：依赖重装 + Electron/Esbuild 原生包下载
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[setup-mac] 清理旧依赖（来自 Windows 的 node_modules 在 Mac 上不可用）..."
rm -rf node_modules package-lock.json

echo "[setup-mac] 安装依赖..."
npm install

echo "[setup-mac] 下载完整 Electron..."
ELECTRON_MIRROR="${ELECTRON_MIRROR:-https://npmmirror.com/mirrors/electron/}" node "$ROOT/scripts/install-electron-mac.js"

echo "[setup-mac] 验证 Electron..."
ELECTRON_BIN="$ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
if [[ ! -x "$ELECTRON_BIN" ]]; then
  echo "[setup-mac] 错误: Electron 未完整安装，请手动执行:" >&2
  echo "  cd node_modules/electron && node install.js" >&2
  exit 1
fi

echo "[setup-mac] 验证 macOS Core..."
if [[ ! -x "$ROOT/resources/core/darwin/porxyCore" ]]; then
  echo "[setup-mac] 警告: 未找到 resources/core/darwin/porxyCore"
  echo "  请先运行: npm run core:copy:mac"
fi

echo "[setup-mac] 完成。启动开发: npm run dev"
