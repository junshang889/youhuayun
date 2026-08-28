$ErrorActionPreference = 'Stop'

$DesktopRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$src = Join-Path $DesktopRoot 'resources\config\bootstrap.json'
$dstDir = Join-Path $DesktopRoot 'android\app\src\main\assets\config'
$dst = Join-Path $dstDir 'bootstrap.json'

if (-not (Test-Path $src)) {
    throw ('bootstrap source not found: ' + $src)
}

New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
Copy-Item $src $dst -Force
Write-Host ('[sync-bootstrap] ' + $src + ' -> ' + $dst) -ForegroundColor Green
