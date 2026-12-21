@echo off
cd /d "%~dp0"
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8190 " ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
echo Starting Soyo server at http://localhost:8190/
echo (이 창을 닫으면 로컬 서버가 종료됩니다.)
start /b "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8190/"
node serve.cjs
pause
