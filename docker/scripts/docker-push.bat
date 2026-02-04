@echo off
setlocal enabledelayedexpansion
REM PDFZaf - Docker Push Script (batch)
REM Prompts for username, token, and tag name, then pushes to Docker Hub.

echo ================================================
echo    PDFZaf - Docker Hub Push
echo ================================================
echo.

where docker >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed or not in PATH.
    pause
    exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker daemon is not running. Please start Docker Desktop.
    pause
    exit /b 1
)

set DEFAULT_IMAGE=pdfzaf

set /p USERNAME="Docker Hub username: "
if "!USERNAME!"=="" (
    echo [ERROR] Username is required.
    pause
    exit /b 1
)

set /p TOKEN="Docker Hub token (or password): "
if "!TOKEN!"=="" (
    echo [ERROR] Token is required.
    pause
    exit /b 1
)

set /p TAG_NAME="Tag name (e.g. latest, v1.0): "
if "!TAG_NAME!"=="" set TAG_NAME=latest

set /p IMAGE_NAME="Image/repo name on Docker Hub (default: pdfzaf): "
if "!IMAGE_NAME!"=="" set IMAGE_NAME=pdfzaf

echo.
echo [INFO] Logging in to Docker Hub...
set "TMP_PWD=%TEMP%\docker_push_pwd_%RANDOM%.tmp"
echo !TOKEN!> "!TMP_PWD!"
docker login -u !USERNAME! --password-stdin < "!TMP_PWD!"
del /q "!TMP_PWD!" 2>nul
if errorlevel 1 (
    echo [ERROR] Docker Hub login failed. Check username and token.
    pause
    exit /b 1
)
echo [OK] Logged in.

set REMOTE=!USERNAME!/!IMAGE_NAME!:!TAG_NAME!
echo [INFO] Tagging local image as !REMOTE! ...
docker tag !DEFAULT_IMAGE!:latest !REMOTE!
if errorlevel 1 (
    echo [ERROR] Tag failed. Ensure the image !DEFAULT_IMAGE!:latest exists (run build first).
    pause
    exit /b 1
)

echo [INFO] Pushing !REMOTE! ...
docker push !REMOTE!
if errorlevel 1 (
    echo [ERROR] Push failed.
    pause
    exit /b 1
)

echo.
echo ================================================
echo    SUCCESS: Pushed !REMOTE!
echo    https://hub.docker.com/r/!USERNAME!/!IMAGE_NAME!
echo ================================================
pause
