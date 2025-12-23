@echo off
setlocal

echo ================================================
echo    PDF Gator - Update & Rebuild
echo ================================================

REM 1. Sync Source Code
call sync_source.bat
if errorlevel 1 (
    echo [ERROR] Synchronization failed.
    pause
    exit /b 1
)

echo.
echo [INFO] Source synchronized. Rebuilding container...
echo.

REM 2. Redeploy (Build & Run)
REM Set PORT to avoid interactive prompt in deploy.bat
if "%PORT%"=="" set PORT=8090

call deploy.bat

if errorlevel 1 (
    echo [ERROR] Deployment failed.
    exit /b 1
)

echo.
echo [SUCCESS] Complete! Folder updated and container rebuilt.
echo.
