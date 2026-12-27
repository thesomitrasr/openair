@echo off
cd /d "%~dp0openair"
docker compose -f compose.yml -f compose.local.yml down
pause
