# Picks who turns speech into captions in TheOpenAir Meet on this computer. Start it with captions-windows.bat.
$ErrorActionPreference = 'Stop'
$file = Join-Path $PSScriptRoot '.env'
if (-not (Test-Path $file)) { Write-Host 'Open start-windows.bat first, then this file again.' -ForegroundColor Yellow; exit 1 }
$text = [IO.File]::ReadAllText($file)
function Put($name, $value) {
  $script:text = ($script:text -replace "(?m)^$name=.*\r?\n?", '').TrimEnd() + "`n"
  if ($value) { $script:text += "$name=$value`n" }
}
function Ask-Key($what) {
  $s = Read-Host "$what (it stays hidden while you paste it)" -AsSecureString
  ([Net.NetworkCredential]::new('', $s).Password).Trim()
}
Write-Host @'
Who should turn speech into captions?

  1  Groq, online. Needs your own key from console.groq.com. Speech is sent to Groq.
  2  Another online service that works like OpenAI's. Speech is sent there.
  3  This computer. Nothing is sent anywhere. Downloads about 500 MB, needs 4 GB of free memory and is slower.
  4  Nobody. Turn captions off.
'@
$pick = Read-Host 'Type 1, 2, 3 or 4'
foreach ($n in 'SPEECH_URL', 'SPEECH_KEY', 'SPEECH_MODEL', 'SPEECH_NAME', 'COMPOSE_PROFILES', 'WHISPER_MODEL') { if ($pick -match '^[1-4]$') { Put $n '' } }
switch ($pick) {
  '1' {
    $key = Ask-Key 'Your Groq key'
    Put 'SPEECH_URL' 'https://api.groq.com/openai/v1'; Put 'SPEECH_KEY' $key; Put 'SPEECH_MODEL' 'whisper-large-v3-turbo'; Put 'COMPOSE_PROFILES' 'captions'
    if ((Read-Host 'Let Groq translate too, with the same key? If not, the model picked in TheOpenAir Hub does it. Type y or n') -match '^y') {
      Put 'AI_URL' 'https://api.groq.com/openai/v1'; Put 'AI_KEY' $key; Put 'AI_MODEL' 'openai/gpt-oss-120b'
    } else { foreach ($n in 'AI_URL', 'AI_KEY', 'AI_MODEL') { Put $n '' } }
  }
  '2' {
    Put 'SPEECH_URL' (Read-Host 'Its address, such as https://api.openai.com/v1').Trim(); Put 'SPEECH_MODEL' (Read-Host 'The name of its speech model').Trim()
    Put 'SPEECH_KEY' (Ask-Key 'Your key'); Put 'COMPOSE_PROFILES' 'captions'
  }
  '3' { Put 'SPEECH_URL' 'http://whisper:8080/v1'; Put 'SPEECH_MODEL' 'whisper'; Put 'WHISPER_MODEL' 'small'; Put 'COMPOSE_PROFILES' 'captions,whisper' }
  '4' { }
  default { Write-Host 'Nothing changed.'; exit 0 }
}
[IO.File]::WriteAllText($file, $text)
Set-Location $PSScriptRoot
docker compose --profile captions --profile whisper -f compose.yml -f compose.local.yml rm -sf captions whisper
& (Join-Path $PSScriptRoot 'windows.ps1')
