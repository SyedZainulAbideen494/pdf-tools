@echo off
echo ================================================
echo    PDFZaf - Full System Refresh ^& Rebuild
echo ================================================

echo [1/3] Syncing translations (public -^> src)...
pushd "%~dp0.."
call npm run sync-translations
popd

echo [2/3] Updating Docker sync folder...
pushd "%~dp0..\docker"
call sync_source.bat

echo [3/3] Rebuilding Docker container...
call rebuild.bat
popd

echo ================================================
echo    SUCCESS: Application is live at 
echo    http://localhost:8090
echo ================================================
