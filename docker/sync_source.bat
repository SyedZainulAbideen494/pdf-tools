@echo off
setlocal
echo [INFO] Synchronizing source code to Docker folder...

set SOURCE_DIR=..
set DEST_DIR=.

REM Check execution directory
if not exist "Dockerfile" (
    echo [ERROR] Please run this script from the docker directory.
    pause
    exit /b 1
)

REM Files to exclude from cleanup (keep these in docker folder)
REM We are just overwriting source files, so we don't strictly need to delete everything first 
REM unless files were deleted in source. Robocopy /MIR can handle exact mirroring (deletes extras).

echo [INFO] Syncing Configuration and Root Files...
copy /Y "%SOURCE_DIR%\package.json" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\package-lock.json" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\vite.config.ts" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\tsconfig.json" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\tailwind.config.js" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\postcss.config.js" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\index.html" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\.env.production" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\App.tsx" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\index.css" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\index.tsx" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\i18n.ts" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\types.ts" "%DEST_DIR%\" >nul
copy /Y "%SOURCE_DIR%\vite-env.d.ts" "%DEST_DIR%\" >nul

REM Sync Directories using Robocopy
REM /MIR = Mirror (copy new, delete extras in dest)
REM /NFL /NDL = No File/Dir List (quiet)
REM Definition of GitIgnore exclusions for Robocopy
set EXCLUDE_DIRS=/XD node_modules dist dist-ssr .vscode .idea .cache logs .git .gemini .agent docker
set EXCLUDE_FILES=/XF *.log *.local .env .env.local .DS_Store Thumbs.db *.tmp *.temp

echo [INFO] Syncing 'public' folder...
robocopy "%SOURCE_DIR%\public" "%DEST_DIR%\public" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo [INFO] Syncing 'components' folder...
robocopy "%SOURCE_DIR%\components" "%DEST_DIR%\components" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo [INFO] Syncing 'hooks' folder...
robocopy "%SOURCE_DIR%\hooks" "%DEST_DIR%\hooks" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo [INFO] Syncing 'scripts' folder...
robocopy "%SOURCE_DIR%\scripts" "%DEST_DIR%\scripts" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo [INFO] Syncing 'services' folder...
robocopy "%SOURCE_DIR%\services" "%DEST_DIR%\services" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo [INFO] Syncing 'src' folder (includes bundled translations)...
robocopy "%SOURCE_DIR%\src" "%DEST_DIR%\src" /MIR /NFL /NDL %EXCLUDE_DIRS% %EXCLUDE_FILES%

echo.
echo [SUCCESS] Docker folder is now up-to-date with source code.
echo.
