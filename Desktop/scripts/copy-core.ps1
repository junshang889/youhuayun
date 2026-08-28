# 从 Clients 编译并复制 Go Core + Helper 到本项目的 resources/core/

$ErrorActionPreference = "Stop"
$HelperServiceName = "porxyHelperService"

$ClientsRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..\Clients")
$DesktopRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

function Stop-HelperServiceIfRunning {
    param([string]$ServiceName)
    $query = sc.exe query $ServiceName 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { return $false }
    if ($query -notmatch "RUNNING") { return $false }
    Write-Host "Stopping service $ServiceName ..."
    sc.exe stop $ServiceName | Out-Null
    for ($i = 0; $i -lt 15; $i++) {
        Start-Sleep -Milliseconds 400
        $state = sc.exe query $ServiceName 2>&1 | Out-String
        if ($state -notmatch "RUNNING") { return $true }
    }
    Write-Warning "Service $ServiceName still running, trying taskkill ..."
    taskkill /F /IM "$ServiceName.exe" 2>$null | Out-Null
    Start-Sleep -Seconds 1
    return $true
}

function Start-HelperServiceIfExists {
    param([string]$ServiceName)
    $query = sc.exe query $ServiceName 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { return }
    if ($query -match "RUNNING") { return }
    Write-Host "Starting service $ServiceName ..."
    sc.exe start $ServiceName | Out-Null
}

Write-Host "Building Core in $ClientsRoot ..."
Push-Location $ClientsRoot
dart run setup.dart windows --out core --arch amd64
Pop-Location

$dstDir = Join-Path $DesktopRoot "resources\core\win32"
New-Item -ItemType Directory -Force -Path $dstDir | Out-Null

$coreSrc = Join-Path $ClientsRoot "libclash\windows\porxyCore.exe"
$coreDst = Join-Path $dstDir "porxyCore.exe"
Copy-Item $coreSrc $coreDst -Force
Write-Host "Copied Core to $coreDst"

# Helper 需与 Core 的 SHA256 匹配（编译时 TOKEN）
$coreHash = (Get-FileHash $coreDst -Algorithm SHA256).Hash.ToLower()
$helperSrcBuilt = Join-Path $ClientsRoot "services\helper\target\release\helper.exe"
$helperDst = Join-Path $dstDir "porxyHelperService.exe"

Write-Host "Building Helper (TOKEN=$coreHash) ..."
Push-Location (Join-Path $ClientsRoot "services\helper")
$env:TOKEN = $coreHash
cargo build --release --features windows-service
if ($LASTEXITCODE -ne 0) {
    Pop-Location
    throw "cargo build helper failed"
}
Pop-Location

if (-not (Test-Path $helperSrcBuilt)) {
    throw "Helper build output not found: $helperSrcBuilt"
}

$wasRunning = Stop-HelperServiceIfRunning -ServiceName $HelperServiceName

try {
    $tmpDst = "$helperDst.tmp"
    Copy-Item $helperSrcBuilt $tmpDst -Force
    if (Test-Path $helperDst) {
        Remove-Item $helperDst -Force
    }
    Move-Item $tmpDst $helperDst -Force
    Write-Host "Copied Helper to $helperDst"
} catch {
    if (Test-Path "$helperDst.tmp") { Remove-Item "$helperDst.tmp" -Force -ErrorAction SilentlyContinue }
    throw "无法覆盖 $helperDst（文件被占用）。请先执行: sc stop $HelperServiceName"
}

if ($wasRunning) {
    Start-HelperServiceIfExists -ServiceName $HelperServiceName
}

Write-Host "Done. Core SHA256 = $coreHash"
