@echo off
cd /d "%~dp0"
echo [0/2] Stopping existing Soyo server on port 8190...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8190 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
echo [1/2] Building Soyo web-dist...
call npx.cmd expo export --platform web --output-dir web-dist --max-workers 2
if errorlevel 1 (
  echo Build failed. Press any key to exit.
  pause >nul
  exit /b 1
)
echo [2/2] Starting Soyo server at http://localhost:8190/
echo (이 창을 닫으면 로컬 서버가 종료됩니다.)
start /b "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8190/"
node serve.cjs
pause
