@echo off
REM PDF Gator - Docker Deployment Script for Windows
REM This script builds and deploys the PDF Gator application using Docker

setlocal enabledelayedexpansion

REM Configuration
set IMAGE_NAME=pdf-gator
set CONTAINER_NAME=pdf-gator
set DEFAULT_PORT=8080

echo ================================================
echo    PDF Gator - Docker Deployment Script
echo ================================================
echo.

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed. Please install Docker Desktop first.
    pause
    exit /b 1
)

echo [OK] Docker is installed
echo.

REM Check if Docker Compose is available
docker compose version >nul 2>&1
if errorlevel 1 (
    docker-compose --version >nul 2>&1
    if errorlevel 1 (
        echo [WARNING] Docker Compose not found. Will use docker build/run commands.
        set USE_COMPOSE=false
    ) else (
        echo [OK] Docker Compose is available
        set USE_COMPOSE=true
        set COMPOSE_CMD=docker-compose
    )
) else (
    echo [OK] Docker Compose is available
    set USE_COMPOSE=true
    set COMPOSE_CMD=docker compose
)

echo.

REM Get the script directory
set SCRIPT_DIR=%~dp0

REM Check for standalone mode (source code in same directory)
if exist "%SCRIPT_DIR%package.json" (
    echo [INFO] Running in portable/standalone mode
    set PROJECT_ROOT=%SCRIPT_DIR%
) else (
    echo [INFO] Running in development mode (source in parent)
    set PROJECT_ROOT=%SCRIPT_DIR%..
)

echo [INFO] Project root: %PROJECT_ROOT%
echo [INFO] Docker files: %SCRIPT_DIR%
echo.

REM Ask for port if not set
if "%PORT%"=="" (
    set /p PORT="Enter port to expose (default: %DEFAULT_PORT%): "
)
if "%PORT%"=="" set PORT=%DEFAULT_PORT%

echo.
echo [INFO] Using port: %PORT%
echo.

REM Stop and remove existing container if it exists
docker ps -a --format "{{.Names}}" | findstr /x "%CONTAINER_NAME%" >nul 2>&1
if not errorlevel 1 (
    echo [INFO] Stopping existing container...
    docker stop %CONTAINER_NAME% >nul 2>&1
    echo [INFO] Removing existing container...
    docker rm %CONTAINER_NAME% >nul 2>&1
    echo [OK] Cleaned up existing container
    echo.
)

REM Build and run based on available tools
if "%USE_COMPOSE%"=="true" (
    echo [INFO] Building and starting with Docker Compose...
    cd /d "%SCRIPT_DIR%"
    
    REM Set environment variable for docker-compose
    set HOST_PORT=%PORT%
    
    %COMPOSE_CMD% up -d --build
    if errorlevel 1 (
        echo [ERROR] Failed to start with Docker Compose
        pause
        exit /b 1
    )
    
    echo [OK] Container started with Docker Compose
) else (
    echo [INFO] Building Docker image...
    docker build -t %IMAGE_NAME% -f "%SCRIPT_DIR%Dockerfile" "%PROJECT_ROOT%"
    if errorlevel 1 (
        echo [ERROR] Failed to build Docker image
        pause
        exit /b 1
    )
    echo [OK] Image built successfully
    echo.
    
    echo [INFO] Starting container...
    docker run -d --name %CONTAINER_NAME% -p %PORT%:80 --restart unless-stopped --env-file "%SCRIPT_DIR%.env.docker" %IMAGE_NAME%
    if errorlevel 1 (
        echo [ERROR] Failed to start container
        pause
        exit /b 1
    )
    echo [OK] Container started successfully
)

echo.

REM Wait a moment for the container to start
timeout /t 3 /nobreak >nul

REM Check if container is running
docker ps --format "{{.Names}}" | findstr /x "%CONTAINER_NAME%" >nul 2>&1
if not errorlevel 1 (
    echo.
    echo ================================================
    echo    Deployment Successful!
    echo ================================================
    echo.
    echo Access your application at: http://localhost:%PORT%
    echo.
    echo Useful commands:
    echo   • View logs:        docker logs -f %CONTAINER_NAME%
    echo   • Stop container:   docker stop %CONTAINER_NAME%
    echo   • Start container:  docker start %CONTAINER_NAME%
    echo   • Remove container: docker rm -f %CONTAINER_NAME%
    echo.
) else (
    echo [ERROR] Container failed to start. Check logs with: docker logs %CONTAINER_NAME%
    pause
    exit /b 1
)

pause
