#!/usr/bin/env bash
# 将 FlClash 的 android 原生模块 vendoring 到 Desktop/android/（替代已删除的 Clients/android）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="${TMPDIR:-/tmp}/FlClash-clone-$$"
ZIP="${TMP}.zip"
REPO="${FLCLASH_REPO:-https://github.com/chen08209/FlClash.git}"

cleanup() {
  rm -rf "$TMP" "$ZIP"
}
trap cleanup EXIT

echo "[setup-android] 目标目录: $ROOT"

if [[ -d "$ROOT/core/src" && -d "$ROOT/service/src" && -d "$ROOT/common/src" ]]; then
  echo "[setup-android] core/service/common 已存在，跳过下载"
  exit 0
fi

if command -v git >/dev/null 2>&1; then
  echo "[setup-android] git clone --depth 1 $REPO"
  git clone --depth 1 "$REPO" "$TMP"
else
  echo "[setup-android] 无 git，尝试 curl 下载 zip"
  curl -fsSL --connect-timeout 60 -o "$ZIP" "https://codeload.github.com/chen08209/FlClash/zip/refs/heads/main"
  unzip -q "$ZIP" -d "${TMP}-extract"
  TMP="$(find "${TMP}-extract" -maxdepth 1 -type d -name 'FlClash-*' | head -1)"
fi

for mod in core service common; do
  src="$TMP/android/$mod"
  dst="$ROOT/$mod"
  if [[ ! -d "$src" ]]; then
    echo "[setup-android] 错误: 缺少 $src" >&2
    exit 1
  fi
  rm -rf "$dst"
  cp -R "$src" "$dst"
  echo "[setup-android] 已复制 $mod"
done

chmod +x "$ROOT/gradlew" 2>/dev/null || true

SDK="$ROOT/../.tools/android-sdk"
if [[ -d "$SDK" ]]; then
  printf 'sdk.dir=%s\n' "$SDK" > "$ROOT/local.properties"
  echo "[setup-android] 已写入 local.properties -> $SDK"
fi

cat <<EOF

完成。下一步：
  cd "$ROOT"
  ./gradlew :app:assembleDebug

编译 Go Core（libclash.so）需 NDK，首次构建 :core 可能较慢。
若仅调试 UI，可先安装历史 APK；重新编译必须先有上述三模块。

EOF
