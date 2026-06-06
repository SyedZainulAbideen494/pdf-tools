@echo off
setlocal enabledelayedexpansion

echo ================================================
echo    PDF Gator - Update Source ^& Rebuild
echo ================================================

REM Set default port if not provided
if "%PORT%"=="" set PORT=8920

echo [INFO] 1. Cleaning up existing container...
docker rm -f pdfzaf >nul 2>&1

echo [INFO] 2. Synchronizing source code...
call sync_source.bat >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Source synchronization failed.
    exit /b 1
)
echo [OK] Source code synchronized.

echo [INFO] 3. Synchronizing secrets (.env, data, api)...
call sync_secrets.bat
if errorlevel 1 (
    echo [ERROR] Secrets synchronization failed.
    exit /b 1
)
echo [OK] Secrets synchronized.

echo [INFO] 4. Building and Deploying...
call deploy.bat

if errorlevel 1 (
    echo [ERROR] Deployment failed.
    exit /b 1
)

echo.
echo [SUCCESS] Application updated and rebuilt on port %PORT%.
echo.
