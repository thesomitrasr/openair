@echo off
setlocal
title TheOpenAir Server
cd /d "%~dp0"
where docker >nul 2>nul || (echo Install Docker Desktop first, from docker.com, and open it. Then double-click start.bat again. & pause & exit /b 1)
docker info >nul 2>nul || (echo Docker Desktop is not running. Open it, wait until it says it is running, then double-click start.bat again. & pause & exit /b 1)
if not exist .env powershell -NoProfile -Command "$r={$b=New-Object byte[] 32;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);-join($b|%%{$_.ToString('x2')})}; [IO.File]::WriteAllText((Join-Path $pwd '.env'),('OPENAIR_DB_PASSWORD='+(&$r)+[Environment]::NewLine+'OPENAIR_SIGNIN_KEY='+(&$r)+[Environment]::NewLine))"
docker node ls >nul 2>nul || docker swarm init --advertise-addr 127.0.0.1 >nul
echo Building and starting. The first time takes several minutes.
docker compose up -d --build || (echo It did not start. The lines above say why. & pause & exit /b 1)
echo Waiting for it to answer...
for /l %%i in (1,1,60) do (curl -s -o nul http://127.0.0.1:8782/ && goto up || timeout /t 2 /nobreak >nul)
:up
start "" http://127.0.0.1:8782
echo TheOpenAir Server is open at http://127.0.0.1:8782
echo To stop it, close this window and stop "openair-server" in Docker Desktop.
pause
