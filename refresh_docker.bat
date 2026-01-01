@echo off
echo ================================================
echo    PDFZaf - Full System Refresh ^& Rebuild
echo ================================================

echo [1/3] Syncing translations (public -^> src)...
call npm run sync-translations

echo [2/3] Updating Docker sync folder...
cd docker
call sync_source.bat

echo [3/3] Rebuilding Docker container...
call rebuild.bat

cd ..
echo ================================================
echo    SUCCESS: Application is live at 
echo    http://localhost:8090
echo ================================================
