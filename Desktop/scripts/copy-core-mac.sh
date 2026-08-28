#!/usr/bin/env bash
# 编译并复制 macOS Go Core 到 resources/core/darwin/
#
# 用法:
#   npm run core:copy:mac
#   CLIENTS_ROOT=/path/to/Clients npm run core:copy:mac
#   bash scripts/copy-core-mac.sh --from /path/to/porxyCore
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${ROOT}/resources/core/darwin"
CORE_NAME="${CI_CLIENT_ENGLISH_NAME:-porxy}"
CORE_BIN="${CORE_NAME}Core"

usage() {
  cat <<EOF
用法:
  bash scripts/copy-core-mac.sh              从 Clients 源码编译
  bash scripts/copy-core-mac.sh --from PATH  复制已有的 macOS Core 二进制

环境变量:
  CLIENTS_ROOT   Clients 目录（默认: ${ROOT}/../Clients）

目标路径:
  ${DEST}/${CORE_BIN}
EOF
}

resolve_clients_root() {
  if [[ -n "${CLIENTS_ROOT:-}" ]]; then
    echo "$(cd "${CLIENTS_ROOT}" && pwd)"
    return
  fi
  echo "${ROOT}/../Clients"
}

find_built_core() {
  local clients="$1"
  local candidates=(
    "${clients}/libclash/macos/${CORE_BIN}"
    "${clients}/libclash/macos/ProxyCore"
    "${clients}/libclash/macos/porxyCore"
  )
  local path
  for path in "${candidates[@]}"; do
    if [[ -f "$path" ]]; then
      echo "$path"
      return 0
    fi
  done
  return 1
}

copy_core_binary() {
  local src="$1"
  mkdir -p "$DEST"
  cp "$src" "${DEST}/${CORE_BIN}"
  chmod +x "${DEST}/${CORE_BIN}"
  echo "[copy-core-mac] 已复制 → ${DEST}/${CORE_BIN}"
}

build_from_clients() {
  local clients="$1"

  if [[ ! -d "$clients" ]]; then
    echo "[copy-core-mac] 错误: 未找到 Clients 目录: $clients" >&2
    echo "" >&2
    echo "当前 Mac 工作区只有 Desktop，缺少 Flutter/Go Core 源码。" >&2
    echo "可选方案:" >&2
    echo "  1) 从 Windows 开发机复制整个 Clients 目录到:" >&2
    echo "     ${ROOT}/../Clients" >&2
    echo "  2) 若已有编译好的 macOS Core，直接指定路径:" >&2
    echo "     bash scripts/copy-core-mac.sh --from /path/to/porxyCore" >&2
    echo "  3) 指定 Clients 路径:" >&2
    echo "     CLIENTS_ROOT=/path/to/Clients npm run core:copy:mac" >&2
    exit 1
  fi

  if ! command -v dart >/dev/null 2>&1; then
    echo "[copy-core-mac] 错误: 未找到 dart，请先安装 Dart SDK" >&2
    echo "  https://dart.dev/get-dart" >&2
    exit 1
  fi

  local existing
  if existing="$(find_built_core "$clients")"; then
    echo "[copy-core-mac] 发现已编译产物，跳过 dart build: $existing"
    copy_core_binary "$existing"
    return
  fi

  echo "[copy-core-mac] 编译 macOS Core..."
  (cd "$clients" && dart run setup.dart macos)

  local built
  if ! built="$(find_built_core "$clients")"; then
    echo "[copy-core-mac] 错误: 编译完成但未找到产物，请检查:" >&2
    echo "  ${clients}/libclash/macos/" >&2
    exit 1
  fi

  copy_core_binary "$built"
}

FROM_PATH=""
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi
if [[ "${1:-}" == "--from" ]]; then
  FROM_PATH="${2:-}"
  if [[ -z "$FROM_PATH" || ! -f "$FROM_PATH" ]]; then
    echo "[copy-core-mac] 错误: --from 需要指向有效的 Core 二进制文件" >&2
    exit 1
  fi
  copy_core_binary "$FROM_PATH"
  exit 0
fi

CLIENTS="$(resolve_clients_root)"
build_from_clients "$CLIENTS"
