# Load portable Node / JDK / Android SDK into the current PowerShell session.
# Usage: . .\scripts\env-tools.ps1

$ErrorActionPreference = 'Stop'

$DesktopRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ToolsRoot = Join-Path $DesktopRoot '.tools'
$NodeDir = Join-Path $ToolsRoot 'node-v20.18.1-win-x64'
$JdkDir = Join-Path $ToolsRoot 'jdk-17'
$SdkRoot = Join-Path $ToolsRoot 'android-sdk'

function Test-ToolPath {
    param([string]$Path, [string]$Label)
    if (-not (Test-Path $Path)) {
        throw ('Missing ' + $Label + ': ' + $Path)
    }
}

Test-ToolPath (Join-Path $NodeDir 'node.exe') 'Node.js'
Test-ToolPath (Join-Path $JdkDir 'bin\java.exe') 'JDK 17'
Test-ToolPath (Join-Path $SdkRoot 'platform-tools\adb.exe') 'Android SDK'

$env:DESKTOP_ROOT = $DesktopRoot
$env:JAVA_HOME = $JdkDir
$env:ANDROID_HOME = $SdkRoot
$env:ANDROID_SDK_ROOT = $SdkRoot

$pathParts = @(
    $NodeDir
    (Join-Path $NodeDir 'node_modules\.bin')
    (Join-Path $JdkDir 'bin')
    (Join-Path $SdkRoot 'platform-tools')
)
$env:Path = ($pathParts -join ';') + ';' + $env:Path

Write-Host ('[env] Desktop=' + $DesktopRoot) -ForegroundColor DarkGray
Write-Host ('[env] Node=' + (node -v)) -ForegroundColor DarkGray
Write-Host ('[env] JAVA_HOME=' + $env:JAVA_HOME) -ForegroundColor DarkGray
