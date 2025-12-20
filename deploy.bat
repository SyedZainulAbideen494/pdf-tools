@echo off
echo Building PDF Tools for production...
echo.

REM Build the project
call npm run build

REM Check if build was successful
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ✗ Build failed!
    echo.
    pause
    exit /b 1
)

echo.
echo ✓ Build successful!
echo.
echo Files are located in the "dist/" folder.
echo The .htaccess file is configured to serve them automatically.
echo.
echo Next steps:
echo 1. Make sure Apache is running in XAMPP Control Panel
echo 2. Access your app at: http://localhost/pdf-tools/
echo.
pause
