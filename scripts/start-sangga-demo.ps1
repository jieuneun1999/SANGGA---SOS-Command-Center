<#
.SYNOPSIS
Checks prerequisites, Docker/Oracle/n8n readiness, and optionally builds and starts
the SANGGA (ResQCity) demo services on Windows without mutating volumes or printing secrets.

.EXAMPLE
pwsh -File scripts/start-sangga-demo.ps1 -CheckOnly
pwsh -File scripts/start-sangga-demo.ps1 -StartServices -ApiPort 4400 -CommandCenterPort 4401 -MobilePort 4402
pwsh -File scripts/start-sangga-demo.ps1 -StopStarted
#>
[CmdletBinding()]
param(
  [switch]$CheckOnly,
  [switch]$StartServices,
  [switch]$StopStarted,
  [switch]$SkipBuild,
  [int]$ApiPort = 4400,
  [int]$CommandCenterPort = 4401,
  [int]$MobilePort = 4402
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pidStatePath = Join-Path $env:TEMP 'sangga-demo-pids.json'
$logDir = Join-Path $env:TEMP 'sangga-demo-logs'

function Import-LocalApiEnv {
  $envFile = Join-Path $repoRoot 'apps/api/.env'
  if (-not (Test-Path $envFile)) { return }
  foreach ($rawLine in (Get-Content -Path $envFile -Encoding UTF8)) {
    $line = $rawLine.Trim()
    if (-not $line -or $line.StartsWith('#')) { continue }
    $eqIndex = $line.IndexOf('=')
    if ($eqIndex -le 0) { continue }
    $key = $line.Substring(0, $eqIndex).Trim()
    if (-not $key) { continue }
    $existing = [Environment]::GetEnvironmentVariable($key, 'Process')
    if (-not [string]::IsNullOrWhiteSpace($existing)) { continue }
    $value = $line.Substring($eqIndex + 1).Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    if (-not [string]::IsNullOrWhiteSpace($value)) {
      [Environment]::SetEnvironmentVariable($key, $value, 'Process')
    }
  }
}

Import-LocalApiEnv

function Write-Section([string]$Title) {
  Write-Host ''
  Write-Host "=== $Title ===" -ForegroundColor Cyan
}

function Test-CommandExists([string]$Name) {
  return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

function Invoke-BoundedExternal {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [string[]]$ArgumentList = @(),
    [int]$TimeoutMs = 5000
  )
  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = $FilePath
  $psi.Arguments = ($ArgumentList | ForEach-Object {
    if ($_ -match '\s') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ }
  }) -join ' '
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.EnvironmentVariables['COREPACK_ENABLE_DOWNLOAD_PROMPT'] = '0'

  $proc = [System.Diagnostics.Process]::new()
  $proc.StartInfo = $psi
  try {
    [void]$proc.Start()
    if (-not $proc.WaitForExit($TimeoutMs)) {
      try { & taskkill /PID $proc.Id /T /F 2>$null | Out-Null } catch {}
      try { $proc.Kill() } catch {}
      return [pscustomobject]@{
        TimedOut = $true
        ExitCode = -1
        StdOut   = ''
        StdErr   = "Timed out after ${TimeoutMs}ms"
      }
    }
    return [pscustomobject]@{
      TimedOut = $false
      ExitCode = $proc.ExitCode
      StdOut   = $proc.StandardOutput.ReadToEnd().Trim()
      StdErr   = $proc.StandardError.ReadToEnd().Trim()
    }
  } finally {
    $proc.Dispose()
  }
}

function Get-ExcludedTcpPortRanges {
  $ranges = @()
  try {
    $output = & netsh interface ipv4 show excludedportrange protocol=tcp 2>$null
    foreach ($line in $output) {
      if ($line -match '^\s*(\d+)\s+(\d+)\s*$') {
        $ranges += [pscustomobject]@{
          Start = [int]$Matches[1]
          End   = [int]$Matches[2]
        }
      }
    }
  } catch {
    # Ignore if netsh is unavailable in restricted shells.
  }
  return $ranges
}

function Test-PortInExcludedRange([int]$Port, $Ranges) {
  if ($Port -ge 2926 -and $Port -le 3225) {
    return $true
  }
  foreach ($range in $Ranges) {
    if ($Port -ge $range.Start -and $Port -le $range.End) {
      return $true
    }
  }
  return $false
}

function Test-PortListening([int]$Port) {
  $listeners = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
  return $null -ne $listeners -and @($listeners).Count -gt 0
}

function Invoke-HttpProbe([string]$Url, [int]$TimeoutSeconds = 3) {
  try {
    $response = Invoke-WebRequest -Uri $Url -Method Get -TimeoutSec $TimeoutSeconds -UseBasicParsing
    return [pscustomobject]@{
      Reachable  = $true
      StatusCode = [int]$response.StatusCode
      Body       = $response.Content
    }
  } catch {
    $statusCode = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $statusCode = [int]$_.Exception.Response.StatusCode
    }
    return [pscustomobject]@{
      Reachable  = $false
      StatusCode = $statusCode
      Body       = ''
    }
  }
}

function Wait-HttpReady([string]$Url, [int]$TimeoutSeconds = 30) {
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $probe = Invoke-HttpProbe -Url $Url -TimeoutSeconds 2
    if ($probe.Reachable -and $probe.StatusCode -ge 200 -and $probe.StatusCode -lt 400) {
      return $probe
    }
    Start-Sleep -Milliseconds 500
  }
  return $null
}

function Get-PrimaryLanIpv4 {
  try {
    $ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
      Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.254.*' -and
        $_.PrefixOrigin -ne 'WellKnown'
      } |
      Select-Object -First 1 -ExpandProperty IPAddress
    if ($ip) { return $ip }
  } catch {}
  return '<YOUR-HOST-LAN-IP>'
}

function Stop-TrackedDemoProcesses {
  Write-Section 'Stopping tracked SANGGA demo processes'
  if (-not (Test-Path $pidStatePath)) {
    Write-Host 'No tracked demo PID file found.'
    return
  }
  $tracked = Get-Content $pidStatePath -Raw | ConvertFrom-Json
  foreach ($entry in $tracked) {
    $procId = [int]$entry.Pid
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc) {
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
      Write-Host "Stopped $($entry.Name) (PID $procId)."
    } else {
      Write-Host "$($entry.Name) (PID $procId) already exited."
    }
  }
  Remove-Item $pidStatePath -Force -ErrorAction SilentlyContinue
}

if ($StopStarted) {
  Stop-TrackedDemoProcesses
  exit 0
}

if (-not $CheckOnly -and -not $StartServices) {
  $CheckOnly = $true
}

Write-Section '1. Toolchain & Environment Presence (values hidden)'
$hasNode = Test-CommandExists 'node'
$hasPnpm = Test-CommandExists 'pnpm'
$hasCorepack = Test-CommandExists 'corepack'
$hasDocker = Test-CommandExists 'docker'

$nodeProbe = if ($hasNode) { Invoke-BoundedExternal -FilePath 'node' -ArgumentList @('--version') -TimeoutMs 4000 } else { $null }
$nodeVersion = if ($null -eq $nodeProbe) { 'MISSING' } elseif ($nodeProbe.TimedOut) { 'TIMEOUT' } else { $nodeProbe.StdOut }

$pnpmProbe = if ($hasPnpm) {
  Invoke-BoundedExternal -FilePath 'cmd.exe' -ArgumentList @('/c', 'pnpm --version') -TimeoutMs 4000
} elseif ($hasCorepack) {
  Invoke-BoundedExternal -FilePath 'cmd.exe' -ArgumentList @('/c', 'corepack pnpm --version') -TimeoutMs 4000
} else {
  $null
}
$pnpmVersion = if ($null -eq $pnpmProbe) { 'MISSING' } elseif ($pnpmProbe.TimedOut) { 'TIMEOUT (corepack download/network blocked)' } elseif ($pnpmProbe.ExitCode -eq 0 -and $pnpmProbe.StdOut) { $pnpmProbe.StdOut } else { "UNAVAILABLE ($($pnpmProbe.StdErr))" }

$dockerProbe = if ($hasDocker) { Invoke-BoundedExternal -FilePath 'docker' -ArgumentList @('--version') -TimeoutMs 4000 } else { $null }
$dockerVersion = if ($null -eq $dockerProbe) { 'MISSING' } elseif ($dockerProbe.TimedOut) { 'TIMEOUT' } else { $dockerProbe.StdOut }

Write-Host "node          : $nodeVersion"
Write-Host "corepack pnpm : $pnpmVersion"
Write-Host "docker        : $dockerVersion"

$envNames = @(
  'ORACLE_USER',
  'ORACLE_PASSWORD',
  'ORACLE_CONNECT_STRING',
  'RESQCITY_JWT_SECRET',
  'RESQCITY_TRACKING_SECRET',
  'SANGGA_N8N_SERVICE_TOKEN',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
  'OPENROUTER_BASE_URL',
  'NVIDIA_API_KEY',
  'NVIDIA_EMBED_MODEL',
  'SANGGA_ENABLE_SYNTHETIC_SENSORS'
)
foreach ($name in $envNames) {
  $val = [Environment]::GetEnvironmentVariable($name, 'Process')
  $state = if ([string]::IsNullOrWhiteSpace($val)) { 'UNSET' } else { 'SET' }
  Write-Host ("env {0,-32}: {1}" -f $name, $state)
}

Write-Section '2. Port & Windows Reserved Range Check'
$excludedRanges = Get-ExcludedTcpPortRanges
foreach ($pair in @(
  @{ Name = 'API'; Port = $ApiPort },
  @{ Name = 'Command Center'; Port = $CommandCenterPort },
  @{ Name = 'Mobile Web'; Port = $MobilePort }
)) {
  $excluded = Test-PortInExcludedRange -Port $pair.Port -Ranges $excludedRanges
  $listening = Test-PortListening -Port $pair.Port
  Write-Host ("{0,-15} port {1}: listening={2}, windowsExcluded={3}" -f $pair.Name, $pair.Port, $listening, $excluded)
  if ($excluded) {
    Write-Warning "Port $($pair.Port) falls in Windows reserved TCP range (e.g. 2926-3225). Prefer ports >= 4400."
  }
}
if ($ApiPort -ne 4400) {
  Write-Host "Note: n8n SANGGA Runtime Config defaults to http://host.docker.internal:4400; update SANGGA Runtime Config if binding API on port $ApiPort." -ForegroundColor Yellow
}

Write-Section '3. Docker, Oracle 26ai & n8n Non-Destructive Health'
$dockerUp = $false
$oracleRunning = $false
$n8nRunning = $false

if ($hasDocker) {
  $dockerInfo = Invoke-BoundedExternal -FilePath 'docker' -ArgumentList @('version', '--format', '{{.Server.Version}}') -TimeoutMs 10000
  if (-not $dockerInfo.TimedOut -and $dockerInfo.ExitCode -eq 0) {
    $dockerUp = $true
    Write-Host "Docker daemon : RUNNING (server $($dockerInfo.StdOut))"
    foreach ($containerName in @('resqcity-oracle-26ai', 'resqcity-n8n')) {
      $inspect = Invoke-BoundedExternal -FilePath 'docker' -ArgumentList @(
        'inspect',
        '--format',
        '{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}',
        $containerName
      ) -TimeoutMs 5000
      if ($inspect.ExitCode -eq 0) {
        Write-Host ("{0,-22}: {1}" -f $containerName, $inspect.StdOut)
        if ($containerName -eq 'resqcity-oracle-26ai' -and $inspect.StdOut.StartsWith('running')) {
          $oracleRunning = $true
        }
        if ($containerName -eq 'resqcity-n8n' -and $inspect.StdOut.StartsWith('running')) {
          $n8nRunning = $true
        }
      } else {
        Write-Host ("{0,-22}: NOT FOUND" -f $containerName)
      }
    }
  } else {
    Write-Host "Docker daemon : STOPPED or UNREACHABLE ($($dockerInfo.StdErr))" -ForegroundColor Yellow
  }
}

$n8nHealth = Invoke-HttpProbe -Url 'http://127.0.0.1:15679/healthz' -TimeoutSeconds 2
Write-Host ("n8n /healthz  : {0}" -f ($(if ($n8nHealth.Reachable) { "HTTP $($n8nHealth.StatusCode) (http://127.0.0.1:15679/)" } else { 'UNREACHABLE' })))

Write-Section '4. Migration 004 Readiness (read-only)'
$oracleEnvReady = (-not [string]::IsNullOrWhiteSpace($env:ORACLE_USER)) -and
                  ($null -ne $env:ORACLE_PASSWORD) -and
                  (-not [string]::IsNullOrWhiteSpace($env:ORACLE_CONNECT_STRING))
if ($oracleEnvReady -and $hasNode) {
  $nodeCheckScript = @'
const { createRequire } = require('node:module');
const path = require('node:path');
const apiPkg = path.resolve(process.cwd(), 'apps/api/package.json');
const req = createRequire(apiPkg);
const oracledb = req('oracledb');
(async () => {
  const conn = await oracledb.getConnection({
    user: process.env.ORACLE_USER,
    password: process.env.ORACLE_PASSWORD,
    connectString: process.env.ORACLE_CONNECT_STRING,
  });
  try {
    const mig = await conn.execute(
      `SELECT MAX(VERSION) AS V FROM RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    const tbl = await conn.execute(
      `SELECT COUNT(*) AS C FROM ALL_TABLES
        WHERE OWNER = 'RESQCITY_APP'
          AND TABLE_NAME IN ('SOS_REPORT_TRACKING','INTELLIGENCE_WORK_ITEMS','INTELLIGENCE_ASSESSMENTS','KNOWLEDGE_DOCUMENTS','KNOWLEDGE_CHUNKS')`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    let embedded = 'N/A';
    try {
      const emb = await conn.execute(
        `SELECT COUNT(*) AS C FROM RESQCITY_APP.KNOWLEDGE_CHUNKS WHERE EMBEDDING IS NOT NULL`,
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      embedded = emb.rows?.[0]?.C ?? 0;
    } catch {}
    console.log(JSON.stringify({
      maxMigrationVersion: mig.rows?.[0]?.V ?? null,
      migration004Tables: tbl.rows?.[0]?.C ?? 0,
      embeddedChunks: embedded,
    }));
  } finally {
    await conn.close();
  }
})().catch((err) => {
  console.error(JSON.stringify({ error: err.code || err.message || 'Oracle check failed' }));
  process.exit(1);
});
'@
  Push-Location $repoRoot
  try {
    $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($nodeCheckScript))
    $oracleProbe = Invoke-BoundedExternal -FilePath 'node' -ArgumentList @('-e', "eval(Buffer.from('$encoded','base64').toString('utf8'))") -TimeoutMs 10000
    if ($oracleProbe.TimedOut) {
      Write-Warning 'Oracle Migration 004 readback timed out.'
    } elseif ($oracleProbe.ExitCode -eq 0) {
      Write-Host "Oracle Migration 004 readback: $($oracleProbe.StdOut)"
    } else {
      $errDetail = if ($oracleProbe.StdErr) { $oracleProbe.StdErr } else { $oracleProbe.StdOut }
      Write-Warning "Oracle Migration 004 readback failed: $errDetail"
    }
  } finally {
    Pop-Location
  }
} elseif ($oracleRunning) {
  Write-Host 'Oracle container is running, but ORACLE_USER/ORACLE_PASSWORD/ORACLE_CONNECT_STRING are unset in this shell; skipped oracledb readiness query.'
} else {
  Write-Host 'Oracle is unreachable or env vars are unset; Migration 004 readiness check skipped.'
}

if ($CheckOnly -and -not $StartServices) {
  Write-Section '5. Live Endpoint Health Probes'
  $apiHealth = Invoke-HttpProbe -Url "http://127.0.0.1:$ApiPort/health" -TimeoutSeconds 2
  $apiOracle = Invoke-HttpProbe -Url "http://127.0.0.1:$ApiPort/oracle/health" -TimeoutSeconds 2
  $apiPublic = Invoke-HttpProbe -Url "http://127.0.0.1:$ApiPort/api/public/facilities" -TimeoutSeconds 2
  $ccProbe = Invoke-HttpProbe -Url "http://127.0.0.1:$CommandCenterPort" -TimeoutSeconds 2
  $mobProbe = Invoke-HttpProbe -Url "http://127.0.0.1:$MobilePort" -TimeoutSeconds 2

  Write-Host ("API /health                : {0}" -f ($(if ($apiHealth.Reachable) { "HTTP $($apiHealth.StatusCode) (http://127.0.0.1:$ApiPort/health)" } else { 'STOPPED' })))
  Write-Host ("API /oracle/health         : {0}" -f ($(if ($apiOracle.Reachable) { "HTTP $($apiOracle.StatusCode) (http://127.0.0.1:$ApiPort/oracle/health)" } else { 'UNAVAILABLE' })))
  Write-Host ("API /api/public/facilities : {0}" -f ($(if ($apiPublic.Reachable) { "HTTP $($apiPublic.StatusCode) (http://127.0.0.1:$ApiPort/api/public/facilities)" } else { 'STOPPED' })))
  Write-Host ("Command Center             : {0}" -f ($(if ($ccProbe.Reachable) { "HTTP $($ccProbe.StatusCode) (http://127.0.0.1:$CommandCenterPort)" } else { 'STOPPED' })))
  Write-Host ("Mobile Web                 : {0}" -f ($(if ($mobProbe.Reachable) { "HTTP $($mobProbe.StatusCode) (http://127.0.0.1:$MobilePort)" } else { 'STOPPED' })))
  Write-Host ("n8n Editor /healthz        : {0}" -f ($(if ($n8nHealth.Reachable) { "HTTP $($n8nHealth.StatusCode) (http://127.0.0.1:15679/)" } else { 'STOPPED' })))
  Write-Host ''
  Write-Host 'Run with -StartServices to build (unless -SkipBuild) and start API, Command Center, and Mobile Web.'
  exit 0
}

Write-Section '5. Building & Starting SANGGA Demo Services'
if (-not $hasNode) {
  throw 'Node.js is required to start SANGGA demo services.'
}
New-Item -ItemType Directory -Path $logDir -Force | Out-Null

$trackedPids = @()
if (Test-Path $pidStatePath) {
  try {
    $trackedPids = @(Get-Content $pidStatePath -Raw | ConvertFrom-Json)
  } catch {
    $trackedPids = @()
  }
}

$apiUrl = "http://127.0.0.1:$ApiPort"
$ccUrl = "http://127.0.0.1:$CommandCenterPort"
$mobileUrl = "http://127.0.0.1:$MobilePort"

# 5a. API Service
if (Test-PortListening -Port $ApiPort) {
  Write-Host "API port $ApiPort is already listening; leaving existing process untouched."
} else {
  $apiDir = Join-Path $repoRoot 'apps/api'
  if (-not $SkipBuild) {
    Write-Host 'Building @resqcity/api (nest build)...'
    Push-Location $apiDir
    try {
      & .\node_modules\.bin\nest.CMD build
      if ($LASTEXITCODE -ne 0) { throw "API build failed with exit code $LASTEXITCODE" }
    } finally {
      Pop-Location
    }
  }
  $apiOut = Join-Path $logDir 'api.out.log'
  $apiErr = Join-Path $logDir 'api.err.log'
  $previousPort = $env:PORT
  $previousCors = $env:RESQCITY_CORS_ORIGINS
  $previousTtl = $env:RESQCITY_JWT_TTL_SECONDS
  try {
    $env:PORT = "$ApiPort"
    $env:RESQCITY_CORS_ORIGINS = "http://localhost:$CommandCenterPort,http://127.0.0.1:$CommandCenterPort,http://localhost:$MobilePort,http://127.0.0.1:$MobilePort"
    # Local presentation: keep staff signed in for 4 hours (the dashboard does not renew tokens).
    if (-not $env:RESQCITY_JWT_TTL_SECONDS) { $env:RESQCITY_JWT_TTL_SECONDS = "14400" }
    $apiProc = Start-Process -FilePath 'node' -ArgumentList @('dist/main.js') -WorkingDirectory $apiDir -RedirectStandardOutput $apiOut -RedirectStandardError $apiErr -PassThru
    $trackedPids += [pscustomobject]@{ Name = 'api'; Pid = $apiProc.Id; Port = $ApiPort }
  } finally {
    $env:PORT = $previousPort
    $env:RESQCITY_CORS_ORIGINS = $previousCors
    $env:RESQCITY_JWT_TTL_SECONDS = $previousTtl
  }
  $ready = Wait-HttpReady -Url "$apiUrl/health" -TimeoutSeconds 30
  if (-not $ready) {
    Write-Warning "API did not respond at $apiUrl/health within 30s. Check $apiErr."
  } else {
    Write-Host "API started at $apiUrl (PID $($apiProc.Id))"
  }
}

# 5b. Command Center (must use --webpack across NTFS junctions)
if (Test-PortListening -Port $CommandCenterPort) {
  Write-Host "Command Center port $CommandCenterPort is already listening; leaving existing process untouched."
} else {
  $ccDir = Join-Path $repoRoot 'apps/command-center'
  $previousNextApi = $env:NEXT_PUBLIC_API_URL
  try {
    $env:NEXT_PUBLIC_API_URL = $apiUrl
    if (-not $SkipBuild) {
      Write-Host 'Building @resqcity/command-center (next build --webpack)...'
      Push-Location $ccDir
      try {
        & .\node_modules\.bin\next.CMD build --webpack
        if ($LASTEXITCODE -ne 0) { throw "Command Center webpack build failed with exit code $LASTEXITCODE" }
      } finally {
        Pop-Location
      }
    }
    $ccOut = Join-Path $logDir 'command-center.out.log'
    $ccErr = Join-Path $logDir 'command-center.err.log'
    $ccProc = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', ".\node_modules\.bin\next.CMD start -p $CommandCenterPort -H 127.0.0.1") -WorkingDirectory $ccDir -RedirectStandardOutput $ccOut -RedirectStandardError $ccErr -PassThru
    $trackedPids += [pscustomobject]@{ Name = 'command-center'; Pid = $ccProc.Id; Port = $CommandCenterPort }
  } finally {
    $env:NEXT_PUBLIC_API_URL = $previousNextApi
  }
  $ccReady = Wait-HttpReady -Url $ccUrl -TimeoutSeconds 30
  if (-not $ccReady) {
    Write-Warning "Command Center did not respond at $ccUrl within 30s. Check $ccErr."
  } else {
    Write-Host "Command Center started at $ccUrl (PID $($ccProc.Id))"
  }
}

# 5c. Mobile Web Export + Static Server
if (Test-PortListening -Port $MobilePort) {
  Write-Host "Mobile web port $MobilePort is already listening; leaving existing process untouched."
} else {
  $mobDir = Join-Path $repoRoot 'apps/mobile'
  $mobDist = Join-Path $mobDir 'dist'
  $previousExpoApi = $env:EXPO_PUBLIC_API_URL
  try {
    $env:EXPO_PUBLIC_API_URL = $apiUrl
    if (-not $SkipBuild -or -not (Test-Path (Join-Path $mobDist 'index.html'))) {
      Write-Host 'Exporting @resqcity/mobile web bundle...'
      Push-Location $mobDir
      try {
        & .\node_modules\.bin\expo.CMD export --platform web --output-dir dist --clear
        if ($LASTEXITCODE -ne 0) { throw "Mobile web export failed with exit code $LASTEXITCODE" }
      } finally {
        Pop-Location
      }
    }
  } finally {
    $env:EXPO_PUBLIC_API_URL = $previousExpoApi
  }

  $staticServerCode = @'
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[1];
const port = Number(process.argv[2]);
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(root, safePath === '/' ? 'index.html' : safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}).listen(port, '127.0.0.1');
'@
  $mobOut = Join-Path $logDir 'mobile-web.out.log'
  $mobErr = Join-Path $logDir 'mobile-web.err.log'
  $staticServerB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($staticServerCode))
  $mobProc = Start-Process -FilePath 'node' -ArgumentList @('-e', "eval(Buffer.from('$staticServerB64','base64').toString('utf8'))", $mobDist, "$MobilePort") -WorkingDirectory $mobDir -RedirectStandardOutput $mobOut -RedirectStandardError $mobErr -PassThru
  $trackedPids += [pscustomobject]@{ Name = 'mobile-web'; Pid = $mobProc.Id; Port = $MobilePort }
  $mobReady = Wait-HttpReady -Url $mobileUrl -TimeoutSeconds 15
  if (-not $mobReady) {
    Write-Warning "Mobile web server did not respond at $mobileUrl within 15s. Check $mobErr."
  } else {
    Write-Host "Mobile Web started at $mobileUrl (PID $($mobProc.Id))"
  }
}

$trackedPids | ConvertTo-Json | Set-Content -Path $pidStatePath -Encoding UTF8

Write-Section '6. Verified SANGGA Demo Endpoints & Metro LAN Hint'
$finalApiHealth = Invoke-HttpProbe -Url "$apiUrl/health" -TimeoutSeconds 3
$finalOracleHealth = Invoke-HttpProbe -Url "$apiUrl/oracle/health" -TimeoutSeconds 3
$finalPublicFacilities = Invoke-HttpProbe -Url "$apiUrl/api/public/facilities" -TimeoutSeconds 3
$finalCc = Invoke-HttpProbe -Url $ccUrl -TimeoutSeconds 3
$finalMob = Invoke-HttpProbe -Url $mobileUrl -TimeoutSeconds 3
$finalN8n = Invoke-HttpProbe -Url 'http://127.0.0.1:15679/healthz' -TimeoutSeconds 3
$lanIp = Get-PrimaryLanIpv4

Write-Host "API Health        : $apiUrl/health -> $(if ($finalApiHealth.Reachable) { "HTTP $($finalApiHealth.StatusCode)" } else { 'UNAVAILABLE' })"
Write-Host "Oracle Health     : $apiUrl/oracle/health -> $(if ($finalOracleHealth.Reachable) { "HTTP $($finalOracleHealth.StatusCode)" } else { 'UNAVAILABLE' })"
Write-Host "Public Facilities : $apiUrl/api/public/facilities -> $(if ($finalPublicFacilities.Reachable) { "HTTP $($finalPublicFacilities.StatusCode)" } else { 'UNAVAILABLE' })"
Write-Host "Command Center    : $ccUrl -> $(if ($finalCc.Reachable) { "HTTP $($finalCc.StatusCode)" } else { 'UNAVAILABLE' })"
Write-Host "Mobile Web        : $mobileUrl -> $(if ($finalMob.Reachable) { "HTTP $($finalMob.StatusCode)" } else { 'UNAVAILABLE' })"
Write-Host "n8n Editor        : http://127.0.0.1:15679/ -> $(if ($finalN8n.Reachable) { "HTTP $($finalN8n.StatusCode)" } else { 'STOPPED' })"
Write-Host "n8n API Base URL  : http://host.docker.internal:$ApiPort"
Write-Host ''
Write-Host "Metro LAN Hint (physical Expo Go device):"
Write-Host "  `$env:EXPO_PUBLIC_API_URL = `"http://${lanIp}:${ApiPort}`""
Write-Host "  corepack pnpm --dir apps/mobile start -- --lan"
Write-Host "Stop tracked processes anytime with: pwsh -File scripts/start-sangga-demo.ps1 -StopStarted"
