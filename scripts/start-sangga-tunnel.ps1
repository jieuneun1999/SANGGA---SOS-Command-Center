<#
.SYNOPSIS
  Opens (or closes) the public SANGGA demo site through ngrok.

.DESCRIPTION
  Requires the local demo to be running first (API 4400, dashboard 4401, SOS app 4402),
  for example: scripts/start-sangga-demo.ps1 -StartServices -SkipBuild

  Starts scripts/sangga-tunnel-gateway.mjs on 127.0.0.1:4411, then ngrok with one endpoint
  that points only at that gateway: the Command Center at /, the SOS app at /sos. The API,
  Oracle and n8n stay local. The ngrok authtoken is read from ngrok's own user config.

.EXAMPLE
  powershell -File scripts/start-sangga-tunnel.ps1          # open the site, print its URLs
  powershell -File scripts/start-sangga-tunnel.ps1 -Stop    # close it
#>
param(
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $env:TEMP 'sangga-demo-logs'
$pidFile = Join-Path $logDir 'tunnel.pids'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Stop-Tunnel {
  if (-not (Test-Path $pidFile)) { Write-Host 'No tunnel is recorded as running.'; return }
  foreach ($line in Get-Content $pidFile) {
    $id = [int]$line
    $proc = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -match '^(node|ngrok)$') {
      Stop-Process -Id $id -Confirm:$false
      Write-Host "Stopped $($proc.ProcessName) ($id)."
    }
  }
  Remove-Item $pidFile -Confirm:$false
  Write-Host 'The public demo site is closed.'
}

if ($Stop) { Stop-Tunnel; return }

if (Test-Path $pidFile) {
  Write-Host 'A tunnel is already recorded as running. Run with -Stop first.'
  return
}

foreach ($port in 4400, 4401, 4402) {
  if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
    throw "Nothing is listening on $port. Start the local demo first (scripts/start-sangga-demo.ps1 -StartServices -SkipBuild)."
  }
}
foreach ($port in 4411, 4040) {
  if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $port is already in use. Close whatever holds it (or run with -Stop) and try again."
  }
}

$ngrok = (Get-Command ngrok.exe -ErrorAction SilentlyContinue).Source
if (-not $ngrok) { $ngrok = Join-Path $env:APPDATA 'npm\node_modules\ngrok\bin\ngrok.exe' }
if (-not (Test-Path $ngrok)) { throw 'ngrok.exe was not found. Install ngrok and add your authtoken first.' }
$userConfig = Join-Path $env:LOCALAPPDATA 'ngrok\ngrok.yml'
if (-not (Test-Path $userConfig)) { throw 'ngrok has no user config yet. Run: ngrok config add-authtoken <your token>' }

$gateway = Start-Process -FilePath 'node' -ArgumentList @((Join-Path $root 'scripts\sangga-tunnel-gateway.mjs')) `
  -WorkingDirectory $root -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $logDir 'gateway.log') -RedirectStandardError (Join-Path $logDir 'gateway.err.log')
$tunnel = Start-Process -FilePath $ngrok -ArgumentList @('start', '--all', '--config', $userConfig, '--config', (Join-Path $root 'scripts\ngrok-sangga.yml'), '--log', 'stdout', '--log-format', 'logfmt') `
  -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $logDir 'ngrok.log') -RedirectStandardError (Join-Path $logDir 'ngrok.err.log')
@($gateway.Id, $tunnel.Id) | Set-Content $pidFile

$urls = $null
for ($attempt = 0; $attempt -lt 30 -and -not $urls; $attempt++) {
  Start-Sleep -Milliseconds 700
  if ($tunnel.HasExited) { break }
  foreach ($probe in @(
      @{ Uri = 'http://127.0.0.1:4040/api/endpoints'; Field = 'endpoints'; Url = 'url'; Upstream = { param($e) $e.upstream.url } },
      @{ Uri = 'http://127.0.0.1:4040/api/tunnels'; Field = 'tunnels'; Url = 'public_url'; Upstream = { param($e) $e.config.addr } })) {
    try {
      $list = @((Invoke-RestMethod -Uri $probe.Uri -TimeoutSec 2).($probe.Field))
      if ($list.Count -ge 1) {
        $urls = foreach ($e in $list) { [pscustomobject]@{ url = $e.($probe.Url); upstream = (& $probe.Upstream $e) } }
        break
      }
    } catch { }
  }
}

if (-not $urls) {
  Write-Host 'ngrok did not open the site. Last ngrok messages:'
  Get-Content (Join-Path $logDir 'ngrok.log') -Tail 8 -ErrorAction SilentlyContinue |
    Where-Object { $_ -notmatch 'authtoken|token=' } | ForEach-Object { Write-Host "  $_" }
  Stop-Tunnel
  exit 1
}

Write-Host ''
$publicUrl = "$(@($urls)[0].url)".TrimEnd('/')
Write-Host 'SANGGA public demo is open:'
Write-Host "  Command Center  $publicUrl/"
Write-Host "  SOS app         $publicUrl/sos"
Write-Host ''
Write-Host 'The first visit shows an ngrok notice page; click "Visit Site" once.'
Write-Host 'Close it after the demo: powershell -File scripts/start-sangga-tunnel.ps1 -Stop'
