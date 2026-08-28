@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

echo.
echo ========================================
echo   Proxy Desktop 一键自动打包
echo ========================================
echo   1. Windows 安装包
echo   2. Android Debug APK
echo   3. 全部（Win + Android）
echo   4. Android 打包并安装到模拟器
echo   5. 仅同步 bootstrap 到 Android
echo   0. 退出
echo.

set /p choice=请选择 [1-5，默认 3]: 
if "%choice%"=="" set choice=3
if "%choice%"=="0" exit /b 0
if "%choice%"=="1" goto win
if "%choice%"=="2" goto android
if "%choice%"=="3" goto all
if "%choice%"=="4" goto android_install
if "%choice%"=="5" goto sync_only
echo 无效选项
pause
exit /b 1

:win
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-all.ps1" -Target win
goto done

:android
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-all.ps1" -Target android
goto done

:all
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-all.ps1" -Target all -SkipCore
goto done

:android_install
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-all.ps1" -Target android -InstallApk
goto done

:sync_only
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\sync-bootstrap.ps1"
goto done

:done
echo.
pause
