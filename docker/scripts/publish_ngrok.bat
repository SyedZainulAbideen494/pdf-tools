@echo off
setlocal enabledelayedexpansion

echo ================================================
echo    PDFZaf - Publish via Ngrok
echo ================================================

REM Check if ngrok is installed in the PATH
where ngrok >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] ngrok is not installed or not in your PATH.
    echo.
    echo To fix this:
    echo 1. Download ngrok from: https://ngrok.com/download
    echo 2. Extract it and add it to your System PATH
    echo 3. Or install via npm: npm install -g ngrok
    echo.
    echo After installing, you must add your authtoken:
    echo ngrok config add-authtoken YOUR_TOKEN_HERE
    echo.
    pause
    exit /b 1
)

REM Set the port (Defaults to 8090 as per refresh_docker.bat)
set PORT=8090

echo [INFO] Exposing local port %PORT% to the internet...
echo [INFO] Press Ctrl+C to stop publishing.
echo.

REM Use 'call' because ngrok installed via npm is a .cmd file. 
REM Without 'call', the script would exit immediately after ngrok starts/stops.
call ngrok http %PORT% --host-header=localhost:%PORT%

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] ngrok failed to start (Exit Code: %errorlevel%). 
    echo Make sure your Docker container is running at http://localhost:%PORT%
)

pause
