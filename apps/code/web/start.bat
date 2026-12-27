@echo off
title TheOpenAir Code
where node >nul 2>nul || (echo Install Node.js first, from nodejs.org, version 22 or later. Then double-click start.bat again. & pause & exit /b 1)
node "%~dp0serve.mjs"
pause
