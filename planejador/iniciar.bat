@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:4321"
node servidor.js
pause
