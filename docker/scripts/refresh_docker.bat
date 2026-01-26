@echo off
setlocal enabledelayedexpansion
echo ================================================
echo    PDFZaf - Full System Refresh ^& Rebuild
echo ================================================

echo [0/4] Checking Docker service...
where docker >nul 2>&1
if !errorlevel! neq 0 (
    echo [ERROR] Docker is not installed or not in PATH.
    pause
    exit /b 1
)

docker info >nul 2>&1
if !errorlevel! == 0 (
    echo [OK] Docker service is running.
    goto sync_translations
)

echo [WARN] Docker is not running.
set /p START_DOCKER="Would you like to start Docker Desktop? (y/n): "
if /i "!START_DOCKER!" neq "y" (
    echo [ERROR] Docker is required to proceed. Exiting.
    pause
    exit /b 1
)

echo [INFO] Starting Docker Desktop...
if exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" (
    start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
) else (
    echo [ERROR] Could not find Docker Desktop.exe. Please start it manually.
    pause
    exit /b 1
)

echo [INFO] Waiting for Docker to start (this may take a minute)...

:wait_docker
docker info >nul 2>&1
if !errorlevel! neq 0 (
    set /a counter+=1
    if !counter! gtr 24 (
        echo [ERROR] Docker failed to start in time. Please check Docker Desktop manually.
        pause
        exit /b 1
    )
    <nul set /p=.
    timeout /t 5 /nobreak >nul
    goto wait_docker
)
echo.
echo [OK] Docker is now running.

:sync_translations
echo [1/4] Syncing translations (public -^> src)...
pushd "%~dp0.."
call npm run sync-translations
popd

echo [2/4] Updating Docker sync folder...
set PORT=8920
pushd "%~dp0..\docker"
call sync_source.bat

echo [3/4] Rebuilding Docker container...
call rebuild.bat
popd

echo [4/6] Pushing to Docker Hub...
echo [INFO] Checking Docker Hub login status...

REM Prompt for Docker Hub username
set /p DOCKER_USERNAME="Enter your Docker Hub username: "
if "!DOCKER_USERNAME!"=="" (
    echo [ERROR] Docker Hub username is required.
    pause
    exit /b 1
)

REM Check if already logged in, if not, prompt for login
docker info 2>nul | findstr /C:"Username: !DOCKER_USERNAME!" >nul
if !errorlevel! neq 0 (
    echo [INFO] Logging in to Docker Hub...
    docker login -u !DOCKER_USERNAME!
    if !errorlevel! neq 0 (
        echo [ERROR] Docker Hub login failed.
        pause
        exit /b 1
    )
)

echo [OK] Docker Hub login successful.

echo [5/6] Tagging and pushing image...
REM Prompt for image name (or use default)
set /p IMAGE_NAME="Enter image name (default: pdfzaf): "
if "!IMAGE_NAME!"=="" set IMAGE_NAME=pdfzaf

REM Get the local image ID or name (assuming it was just built)
echo [INFO] Tagging image as !DOCKER_USERNAME!/!IMAGE_NAME!:latest...
docker tag !IMAGE_NAME!:latest !DOCKER_USERNAME!/!IMAGE_NAME!:latest
if !errorlevel! neq 0 (
    echo [ERROR] Failed to tag image. Make sure the image exists.
    pause
    exit /b 1
)

echo [INFO] Pushing !DOCKER_USERNAME!/!IMAGE_NAME!:latest to Docker Hub...
docker push !DOCKER_USERNAME!/!IMAGE_NAME!:latest
if !errorlevel! neq 0 (
    echo [ERROR] Failed to push image to Docker Hub.
    pause
    exit /b 1
)

echo [OK] Image successfully pushed to Docker Hub!

echo [6/6] Finalizing...
echo ================================================
echo    SUCCESS: Application is live at 
echo    http://localhost:8920
echo    Docker Hub: https://hub.docker.com/r/!DOCKER_USERNAME!/!IMAGE_NAME!
echo ================================================
