@echo off
rem Starts TheOpenAir Player on Windows. The first time it downloads Electron, the window the app runs in, from its official page.
rem Everything stays in the folder "run" next to this file. Delete the folder and it is all gone.
setlocal
title TheOpenAir Player
cd /d "%~dp0"
set "RUN=%~dp0run"
set "ZIP=%RUN%\electron.zip"
if exist "%RUN%\electron\electron.exe" goto more
if not exist "%RUN%" mkdir "%RUN%"
echo Getting TheOpenAir Player ready. This happens only the first time, about 150 MB...
curl.exe -fL -o "%ZIP%" "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip"
if errorlevel 1 goto failed
certutil -hashfile "%ZIP%" SHA256 | findstr /i "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3" >nul
if errorlevel 1 goto damaged
mkdir "%RUN%\electron" 2>nul
tar.exe -xf "%ZIP%" -C "%RUN%\electron"
if errorlevel 1 goto failed
del "%ZIP%"
:more
if exist "%RUN%\ffmpeg\ffmpeg.exe" goto start
echo Getting the part for older video files, about 80 MB...
curl.exe -fL -o "%RUN%\ffmpeg.zip" "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-lgpl-shared.zip"
if errorlevel 1 (
  echo That part could not be downloaded. MP4 and most videos will still play.
  goto start
)
mkdir "%RUN%\ffmpeg" 2>nul
tar.exe -xf "%RUN%\ffmpeg.zip" -C "%RUN%\ffmpeg" --strip-components=2 "*/bin/*"
del "%RUN%\ffmpeg.zip"
:start
set "OPENAIR_FFMPEG=%RUN%\ffmpeg"
start "" "%RUN%\electron\electron.exe" "%~dp0windows-app" %*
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
