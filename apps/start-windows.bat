@echo off
rem Shows TheOpenAir apps in this folder and starts the one you pick.
setlocal enabledelayedexpansion
title TheOpenAir
cd /d "%~dp0"
:menu
cls
echo.
echo   TheOpenAir, by Timidlly
echo.
set n=0
for %%a in (hub browser pdf player video draw photo design motion 3d office accounts social meet server code voice) do (
  set "f="
  if exist "%%a\start.bat" set "f=start.bat"
  if exist "%%a\start-windows.bat" set "f=start-windows.bat"
  if defined f (
    set /a n+=1
    set "go!n!=%%a"
    set "file!n!=!f!"
    set "note="
    if "%%a"=="hub" set "note=  all your apps, files and AI models"
    if "%%a"=="social" set "note=  needs Node.js"
    if "%%a"=="meet" set "note=  needs Docker Desktop"
    if "%%a"=="server" set "note=  needs Docker Desktop"
    echo   !n!  %%a!note!
  )
)
echo.
set "pick="
set /p "pick=Type a number and press Enter, or just Enter to close: "
if not defined pick exit /b 0
set "pick=%pick:"=%"
if not defined go%pick% goto menu
start "" /d "%~dp0!go%pick%!" cmd /c "!file%pick%!"
goto menu
