param(
  [int]$Port = 4273
)

$InfinityDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $InfinityDir
$Url = "http://localhost:$Port/"

function Test-ServerAlive {
  try {
    $res = Invoke-WebRequest -Uri "${Url}api/health" -UseBasicParsing -TimeoutSec 2
    return ($res.StatusCode -eq 200)
  } catch {
    return $false
  }
}

if (-not (Test-ServerAlive)) {
  Start-Process -FilePath "node" -ArgumentList "`"$InfinityDir\server.mjs`" $Port" -WorkingDirectory $ProjectRoot -WindowStyle Hidden
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 250
    if (Test-ServerAlive) { break }
  }
}

Start-Process $Url
