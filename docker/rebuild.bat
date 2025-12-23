@echo off
setlocal enabledelayedexpansion

echo ================================================
echo    PDF Gator - Update Source ^& Rebuild
echo ================================================

REM Set default port if not provided
if "%PORT%"=="" set PORT=8090

echo [INFO] 1. Cleaning up existing container...
docker rm -f pdf-gator >nul 2>&1

echo [INFO] 2. Synchronizing source code...
call sync_source.bat >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Synchronization failed.
    exit /b 1
)
echo [OK] Source code synchronized.

echo [INFO] 3. Building and Deploying...
call deploy.bat

if errorlevel 1 (
    echo [ERROR] Deployment failed.
    exit /b 1
)

echo.
echo [SUCCESS] Application updated and rebuilt on port %PORT%.
echo.
