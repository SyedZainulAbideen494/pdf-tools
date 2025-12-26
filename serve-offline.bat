@echo off
echo Starting PDF Gator offline server...
echo.
echo Open your browser and go to: http://localhost:8080
echo.
echo Press Ctrl+C to stop the server
echo.
cd dist
npx -y serve -s . -p 8080
