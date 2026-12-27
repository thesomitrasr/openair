# Starts TheOpenAir Meet on a Windows computer with Docker Desktop. Start it with start-windows.bat.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Stop-With($text) { Write-Host "`n$text" -ForegroundColor Yellow; exit 1 }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Stop-With 'Docker Desktop is not installed. Install it from docker.com, start it, then open this file again.' }
$ErrorActionPreference = 'Continue'
docker info *> $null
if ($LASTEXITCODE -ne 0) { Stop-With 'Docker Desktop is not running. Start it, wait until it says "running", then open this file again.' }
$ErrorActionPreference = 'Stop'

function Secret { $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }
# The address of this computer in its own network: the sound and picture of a call go there.
$ip = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { $_.IPv4Address } | Select-Object -First 1 -ExpandProperty IPAddress
if (-not $ip) { $ip = '127.0.0.1' }
$file = Join-Path $PSScriptRoot '.env'
if (Test-Path $file) { $text = [IO.File]::ReadAllText($file) -replace '(?m)^NODE_IP=.*$', "NODE_IP=$ip" }
else {
  $text = @(
    '# Secrets of this app. Never share this file or put it in a repo.', 'DOMAIN=localhost', 'OPENAIR_HTTPS=False',
    "OPENAIR_SETUP_CODE=$((Secret).Substring(0, 12))", "OPENAIR_MEET_TOKEN=$(Secret)", "DJANGO_SECRET_KEY=$(Secret)", "DB_PASSWORD=$(Secret)",
    'LIVEKIT_API_KEY=openair', "LIVEKIT_API_SECRET=$(Secret)", "NODE_IP=$ip", '') -join "`n"
}
[IO.File]::WriteAllText($file, $text)

Write-Host 'Building and starting TheOpenAir Meet. The first time takes a while.'
docker compose -f compose.yml -f compose.local.yml up -d --build
if ($LASTEXITCODE -ne 0) { Stop-With 'It did not start. Send a picture of this window to Claude.' }
Write-Host 'Waiting for it to answer'
$up = $false
foreach ($i in 1..60) { try { Invoke-WebRequest -UseBasicParsing 'http://localhost:8783/api/v1.0/config/' | Out-Null; $up = $true; break } catch { Start-Sleep 2 } }
if (-not $up) { docker compose -f compose.yml -f compose.local.yml logs --tail 40; Stop-With 'It started but does not answer. Send a picture of this window to Claude.' }
$code = ([regex]'(?m)^OPENAIR_SETUP_CODE=(\w+)').Match($text).Groups[1].Value
Write-Host "`nTheOpenAir Meet is running at http://localhost:8783" -ForegroundColor Green
Write-Host "Setup code for your first account: $code"
Start-Process 'http://localhost:8783/sign-in'
