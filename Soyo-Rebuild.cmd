@echo off
cd /d "%~dp0"
echo [1/2] Building Soyo web-dist...
call npx.cmd expo export --platform web --output-dir web-dist --max-workers 2
if errorlevel 1 (
  echo Build failed. Press any key to exit.
  pause >nul
  exit /b 1
)
echo [2/2] Starting Soyo server at http://localhost:8190/
start "" http://localhost:8190/
node serve.cjs
pause
