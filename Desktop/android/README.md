# Proxy Desktop — Android（Kotlin）

纯 **Kotlin + Jetpack Compose** 安卓客户端，业务逻辑对齐 `Desktop/` Electron 主进程；VPN/Core 依赖 FlClash 原生模块（`core` / `service` / `common`）。

## 架构对照

| Electron (`Desktop/src/main`) | Android Kotlin |
|-------------------------------|----------------|
| `config-service.ts` | `data/config/ConfigService.kt` |
| `config-crypto.ts` | `data/config/ConfigCrypto.kt` |
| `panel-api.ts` | `data/api/PanelApi.kt` |
| `panel-controller.ts` | `domain/PanelController.kt` |
| `vpn-controller.ts` | `vpn/VpnController.kt` |
| `core-service.ts` | `core/CoreBridge.kt` + `vpn/ClashServiceBridge.kt` |
| `electron-store` | `data/store/AppStore.kt` |
| React UI | Compose `ui/screens/` |

## 前置条件

1. **Android Studio** + SDK + NDK `27.3.13750724`
2. **原生三模块**（首次需下载，不再依赖已删除的 `Clients/`）：

```bash
cd Desktop/android
bash scripts/setup-android-modules.sh
```

脚本会从 [FlClash](https://github.com/chen08209/FlClash) 复制 `core`、`service`、`common` 到本目录。

3. **`local.properties`** 中配置 `sdk.dir`（脚本可自动写入 `Desktop/.tools/android-sdk`）

4. **JDK 17**（Gradle 必需，项目 target 为 Java 17）：

```bash
cd Desktop/android
bash scripts/setup-java.sh
# 或手动：brew install openjdk@17
export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
```

5. **Go Core（libclash.so）**：首次构建 `:core` 需 NDK 编译，耗时较长

## 构建 / 运行

```bash
cd Desktop/android
chmod +x gradlew
./gradlew :app:assembleDebug
./gradlew :app:installDebug   # 安装到已连接设备
```

产物：`app/build/outputs/apk/debug/app-debug.apk`

也可用 **Android Studio** 打开 `Desktop/android` 目录直接 Run。

## 已实现功能

- 远程 bootstrap 配置（AES 解密，与 Electron 一致）
- 登录 / 注册（应用内，邮箱验证码）
- **自动登录** + 邮箱持久化（`rememberLogin`）
- 订阅 YAML 下载、节点列表、10 分钟自动刷新订阅
- 前台恢复时账号轻量同步
- Core 初始化、VPN 连接/断开（TUN）
- Compose UI：登录、注册、连接、商城、工单、个人中心等

## 目录

```
Desktop/android/
├── app/                         # Kotlin 应用 + Compose UI
├── core/ service/ common/       # setup-android-modules.sh 生成
├── scripts/setup-android-modules.sh
├── settings.gradle.kts
└── README.md
```

## 待扩展

- fallback 连接代理、DNS TXT 竞速
- 延迟测速优化、自动更新
- 忘记密码流程（应用内）
