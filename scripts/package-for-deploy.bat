@echo off
title PDF Tools - Package for deploy
cd /d "%~dp0.."
echo.
call npm run package:deploy
echo.
pause
