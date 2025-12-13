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
echo Files built in: dist\
echo.
echo Next steps:
echo 1. Restart Apache in XAMPP Control Panel (Stop, then Start)
echo 2. Access your app at: https://localhost/pdf-tools/
echo.
echo The .htaccess file will automatically serve files from the dist folder.
echo.
pause
