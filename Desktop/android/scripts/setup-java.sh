#!/usr/bin/env bash
# 为 Android Gradle 配置 JDK 17（macOS，不依赖 Homebrew 大文件下载）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="$(cd "$ROOT/.." && pwd)/.tools"
GRADLE_PROPS="$ROOT/gradle.properties"
MARKER="$TOOLS/jdk-17/.installed"

arch="$(uname -m)"
case "$arch" in
  arm64) ADOPTIUM_ARCH="aarch64" ;;
  x86_64) ADOPTIUM_ARCH="x64" ;;
  *)
    echo "[setup-java] 不支持的 CPU 架构: $arch" >&2
    exit 1
    ;;
esac

ADOPTIUM_URL="https://api.adoptium.net/v3/binary/latest/17/ga/mac/${ADOPTIUM_ARCH}/jdk/hotspot/normal/eclipse?project=jdk"

find_java_home() {
  if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
    echo "$JAVA_HOME"
    return 0
  fi
  if command -v /usr/libexec/java_home >/dev/null 2>&1; then
    local j17
    j17="$(/usr/libexec/java_home -v 17 2>/dev/null || true)"
    if [[ -n "$j17" && -x "$j17/bin/java" ]]; then
      echo "$j17"
      return 0
    fi
  fi
  for candidate in \
    "$TOOLS/jdk-17/Contents/Home" \
    "$TOOLS/jdk-17" \
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"; do
    if [[ -x "$candidate/bin/java" ]]; then
      echo "$candidate"
      return 0
    fi
  done
  # Temurin 解压目录名带版本号
  if [[ -d "$TOOLS" ]]; then
    local found
    found="$(find "$TOOLS" -maxdepth 3 -path '*/Contents/Home/bin/java' -print -quit 2>/dev/null || true)"
    if [[ -n "$found" ]]; then
      dirname "$(dirname "$(dirname "$found")")"
      return 0
    fi
  fi
  return 1
}

download_temurin() {
  mkdir -p "$TOOLS"
  local archive="$TOOLS/temurin-17.tar.gz"
  local extract="$TOOLS/temurin-17-extract-$$"
  echo "[setup-java] 从 Adoptium 下载 JDK 17 ($ADOPTIUM_ARCH)..."
  echo "[setup-java] URL: $ADOPTIUM_URL"
  rm -f "$archive"
  mkdir -p "$extract"
  if ! curl -fL --retry 5 --retry-delay 3 --connect-timeout 30 -C - -o "$archive" "$ADOPTIUM_URL"; then
    echo "[setup-java] 下载失败。可手动下载后解压到 $TOOLS/jdk-17：" >&2
    echo "  https://adoptium.net/temurin/releases/?version=17&os=mac&arch=$ADOPTIUM_ARCH" >&2
    rm -rf "$extract"
    return 1
  fi
  tar -xzf "$archive" -C "$extract"
  rm -rf "$TOOLS/jdk-17"
  local unpacked
  unpacked="$(find "$extract" -maxdepth 1 -mindepth 1 -type d | head -1)"
  if [[ ! -d "$unpacked/Contents/Home" ]]; then
    echo "[setup-java] 解压结构异常: $unpacked" >&2
    rm -rf "$extract" "$archive"
    return 1
  fi
  mv "$unpacked" "$TOOLS/jdk-17"
  touch "$MARKER"
  rm -rf "$extract" "$archive"
  echo "$TOOLS/jdk-17/Contents/Home"
}

write_gradle_java_home() {
  local java_home_dir="$1"
  local tmp
  tmp="$(mktemp)"
  if [[ -f "$GRADLE_PROPS" ]]; then
    grep -v '^org.gradle.java.home=' "$GRADLE_PROPS" > "$tmp" || true
  fi
  mv "$tmp" "$GRADLE_PROPS"
  printf '\norg.gradle.java.home=%s\n' "$java_home_dir" >> "$GRADLE_PROPS"
}

# 无效的 JAVA_HOME 会导致 gradlew 直接失败，先忽略
if [[ -n "${JAVA_HOME:-}" && ! -x "$JAVA_HOME/bin/java" ]]; then
  echo "[setup-java] 警告: 当前 JAVA_HOME 无效，将忽略: $JAVA_HOME"
  unset JAVA_HOME
fi

JAVA_HOME_DIR="$(find_java_home || true)"
if [[ -z "${JAVA_HOME_DIR:-}" ]]; then
  JAVA_HOME_DIR="$(download_temurin)"
fi

if [[ ! -x "$JAVA_HOME_DIR/bin/java" ]]; then
  echo "[setup-java] 仍无法找到 JDK 17" >&2
  exit 1
fi

write_gradle_java_home "$JAVA_HOME_DIR"

echo "[setup-java] 使用 JDK: $JAVA_HOME_DIR"
"$JAVA_HOME_DIR/bin/java" -version

cat <<EOF

[setup-java] 已写入 gradle.properties

请在本终端执行（或加入 ~/.zshrc）：
  export JAVA_HOME="$JAVA_HOME_DIR"
  export PATH="\$JAVA_HOME/bin:\$PATH"

然后编译：
  cd "$ROOT"
  ./gradlew :app:assembleDebug

EOF
