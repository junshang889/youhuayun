# One-click build (Windows desktop / Android / both)
# Uses portable toolchain under Desktop/.tools — no global npm required.
#
# Examples:
#   .\scripts\build-all.ps1
#   .\scripts\build-all.ps1 -Target win
#   .\scripts\build-all.ps1 -Target android -InstallApk
#   .\scripts\build-all.ps1 -SkipCore

param(
    [ValidateSet('win', 'android', 'all')]
    [string]$Target = 'all',

    [switch]$SkipCore,
    [switch]$InstallApk,
    [switch]$SkipBootstrapSync,
    [switch]$EncryptConfig
)

$ErrorActionPreference = 'Stop'
$StartedAt = Get-Date

function Write-Step([string]$Message) {
    Write-Host ''
    Write-Host ('==> ' + $Message) -ForegroundColor Cyan
}

function Invoke-Npm {
    param([string[]]$Args)
    $npm = Join-Path $env:DESKTOP_ROOT '.tools\node-v20.18.1-win-x64\npm.cmd'
    & $npm @Args
    if ($LASTEXITCODE -ne 0) {
        throw ('npm failed: npm ' + ($Args -join ' '))
    }
}

function Format-Mb([long]$Bytes) {
    return [math]::Round($Bytes / 1MB, 1)
}

. (Join-Path $PSScriptRoot 'env-tools.ps1')

Write-Step 'Sync bootstrap.json to Android assets'
if ($SkipBootstrapSync) {
    Write-Host '[skip] bootstrap sync skipped' -ForegroundColor Yellow
} else {
    & (Join-Path $PSScriptRoot 'sync-bootstrap.ps1')
}

if ($EncryptConfig) {
    Write-Step 'Encrypt remote_app_config.json (upload OSS manually)'
    $configJson = Join-Path $env:DESKTOP_ROOT '..\Clients\config\remote_app_config.json'
    if (-not (Test-Path $configJson)) {
        Write-Warning ('Config not found: ' + $configJson)
    } else {
        $node = Join-Path $env:DESKTOP_ROOT '.tools\node-v20.18.1-win-x64\node.exe'
        $encryptScript = Join-Path $env:DESKTOP_ROOT 'scripts\encrypt-config.mjs'
        & $node $encryptScript --input $configJson
        Write-Host '[config] Ciphertext saved under Clients/config/*.encrypted.txt' -ForegroundColor Yellow
    }
}

$needWin = ($Target -eq 'win') -or ($Target -eq 'all')
$needAndroid = ($Target -eq 'android') -or ($Target -eq 'all')

if ($needWin -and -not $SkipCore) {
    Write-Step 'Build Windows Core + Helper'
    & (Join-Path $PSScriptRoot 'copy-core.ps1')
} elseif ($needWin -and $SkipCore) {
    Write-Host '[skip] Core/Helper rebuild skipped' -ForegroundColor Yellow
}

if ($needWin) {
    Write-Step 'Build Electron Windows installer'
    Push-Location $env:DESKTOP_ROOT
    try {
        Invoke-Npm @('run', 'build')
        Invoke-Npm @('run', 'build:win')
    } finally {
        Pop-Location
    }

    $releaseDir = Join-Path $env:DESKTOP_ROOT 'release'
    if (Test-Path $releaseDir) {
        Get-ChildItem $releaseDir -File |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 5 |
            ForEach-Object {
                $mb = Format-Mb $_.Length
                Write-Host ('WIN: ' + $_.FullName + ' (' + $mb + ' MB)') -ForegroundColor Green
            }
    }
}

if ($needAndroid) {
    Write-Step 'Build Android Debug APK'
    Push-Location (Join-Path $env:DESKTOP_ROOT 'android')
    try {
        & .\gradlew.bat :app:assembleDebug --no-daemon
        if ($LASTEXITCODE -ne 0) {
            throw 'Gradle assembleDebug failed'
        }
    } finally {
        Pop-Location
    }

    $apk = Join-Path $env:DESKTOP_ROOT 'android\app\build\outputs\apk\debug\app-debug.apk'
    if (-not (Test-Path $apk)) {
        throw ('APK not found: ' + $apk)
    }

    $info = Get-Item $apk
    $mb = Format-Mb $info.Length
    Write-Host ('ANDROID: ' + $info.FullName) -ForegroundColor Green
    Write-Host ('ANDROID: ' + $mb + ' MB, built at ' + $info.LastWriteTime) -ForegroundColor Green

    if ($InstallApk) {
        Write-Step 'adb install to device/emulator'
        $adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
        & $adb devices
        & $adb install -r $apk
        if ($LASTEXITCODE -ne 0) {
            throw 'adb install failed — connect a device or emulator first'
        }
        Write-Host '[android] install OK' -ForegroundColor Green
    }
}

$elapsedMin = [math]::Round(((Get-Date) - $StartedAt).TotalMinutes, 1)
Write-Host ''
Write-Host ('Done in ' + $elapsedMin + ' min') -ForegroundColor Cyan
