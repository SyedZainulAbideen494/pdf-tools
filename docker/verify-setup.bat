@echo off
REM PDF Gator - Docker Setup Verification Script (Windows)
REM This script verifies that all required files are present and Docker is ready

setlocal enabledelayedexpansion

echo ================================================
echo    PDF Gator - Docker Setup Verification
echo ================================================
echo.

REM Check if we're in the docker directory
if not exist "Dockerfile" (
    echo [ERROR] Dockerfile not found
    echo Please run this script from the docker\ directory
    pause
    exit /b 1
)

echo [OK] Running from correct directory
echo.

REM Check required files
echo Checking required files...

set MISSING_FILES=0

set FILES=Dockerfile docker-compose.yml nginx.conf default.conf.template docker-entrypoint.sh .dockerignore .env.docker deploy.sh deploy.bat README.md

for %%f in (%FILES%) do (
    if exist "%%f" (
        echo [OK] %%f
    ) else (
        echo [MISSING] %%f
        set /a MISSING_FILES+=1
    )
)

if %MISSING_FILES% gtr 0 (
    echo.
    echo [ERROR] %MISSING_FILES% file(s) missing
    pause
    exit /b 1
)

echo.
echo [OK] All required files present
echo.

REM Check Docker installation
echo Checking Docker installation...

docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed
    echo Please install Docker Desktop from: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('docker --version') do set DOCKER_VERSION=%%i
echo [OK] Docker is installed: %DOCKER_VERSION%

REM Check Docker Compose
docker compose version >nul 2>&1
if errorlevel 1 (
    docker-compose --version >nul 2>&1
    if errorlevel 1 (
        echo [WARNING] Docker Compose not found (optional)
    ) else (
        for /f "tokens=*" %%i in ('docker-compose --version') do set COMPOSE_VERSION=%%i
        echo [OK] Docker Compose is available: !COMPOSE_VERSION!
    )
) else (
    for /f "tokens=*" %%i in ('docker compose version') do set COMPOSE_VERSION=%%i
    echo [OK] Docker Compose is available: !COMPOSE_VERSION!
)

REM Check if Docker daemon is running
docker ps >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker daemon is not running
    echo Please start Docker Desktop
    pause
    exit /b 1
)

echo [OK] Docker daemon is running
echo.

REM Check parent directory files
echo Checking parent directory structure...

if exist "..\package.json" (
    echo [OK] package.json
) else (
    echo [MISSING] package.json
)

if exist "..\index.html" (
    echo [OK] index.html
) else (
    echo [MISSING] index.html
)

if exist "..\vite.config.ts" (
    echo [OK] vite.config.ts
) else (
    echo [MISSING] vite.config.ts
)

REM Summary
echo.
echo ================================================
echo    Setup Verification Complete!
echo ================================================
echo.
echo Your Docker setup is ready for deployment!
echo.
echo Next steps:
echo   1. Review .env.docker and customize if needed
echo   2. Run: deploy.bat (Windows) or ./deploy.sh (Linux/Mac)
echo   3. Or use: docker compose up -d --build
echo.
echo For more information, see README.md
echo.

pause
