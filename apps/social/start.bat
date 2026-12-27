@echo off
title TheOpenAir Social
where node >nul 2>nul || (echo Install Node.js first, from nodejs.org, version 22 or later. & pause & exit /b 1)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8781"
node "%~dp0server.mjs"
pause
