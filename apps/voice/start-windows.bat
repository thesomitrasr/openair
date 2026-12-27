@echo off
rem Starts TheOpenAir Voice on Windows. If Node.js isn't on this computer, it downloads Electron from its official page and uses the Node inside it.
rem Everything stays in the folder "run" next to this file. Delete the folder and it is all gone.
setlocal
title TheOpenAir Voice
cd /d "%~dp0"
where node >nul 2>nul && (set "NODE=node" & goto start)
set "RUN=%~dp0run"
set "ZIP=%RUN%\electron.zip"
if exist "%RUN%\electron\electron.exe" goto own
if not exist "%RUN%" mkdir "%RUN%"
echo Getting TheOpenAir Voice ready. This happens only the first time, about 150 MB...
curl.exe -fL -o "%ZIP%" "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip"
if errorlevel 1 goto failed
certutil -hashfile "%ZIP%" SHA256 | findstr /i "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3" >nul
if errorlevel 1 goto damaged
mkdir "%RUN%\electron" 2>nul
tar.exe -xf "%ZIP%" -C "%RUN%\electron"
if errorlevel 1 goto failed
del "%ZIP%"
:own
set "ELECTRON_RUN_AS_NODE=1"
set "NODE=%RUN%\electron\electron.exe"
:start
echo TheOpenAir Voice is running. Keep this window open. Close it to stop it.
start "" http://127.0.0.1:8784
"%NODE%" server.mjs
pause
exit /b 0
:damaged
del "%ZIP%"
echo The download was damaged. Please run this file again.
pause
exit /b 1
:failed
echo The download did not work. Check the internet connection, then run this file again.
pause
exit /b 1
