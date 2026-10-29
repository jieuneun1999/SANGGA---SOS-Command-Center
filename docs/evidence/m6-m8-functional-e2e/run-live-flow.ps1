param([switch]$ApproveIsolatedWrites)

$ErrorActionPreference = 'Stop'
if (-not $ApproveIsolatedWrites) { throw 'Requires explicit approval of isolated writes and exact fixture cleanup.' }
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$nodeExecutable = 'C:/Program Files/nodejs/node.exe'
if (Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue) {
  throw 'Port 3000 is occupied. Inspect its owner; this helper will not stop it.'
}
$credentialInput = Read-Host 'Existing local Oracle application password' -AsSecureString
$credentialPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($credentialInput)
$variableNames = @('ORACLE_USER','ORACLE_PASSWORD','ORACLE_CONNECT_STRING','RESQCITY_JWT_SECRET',
  'RESQCITY_M8_TEST_PASSWORD','RESQCITY_LIVE_E2E_APPROVED','RESQCITY_SOS_DEVICE_INSTALLATION_ID',
  'RESQCITY_CORS_ORIGINS','NODE_OPTIONS')
$previousValues = @{}
foreach ($name in $variableNames) { $previousValues[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
$previousLocation = Get-Location
try {
  $env:ORACLE_USER = 'RESQCITY_APP'
  $env:ORACLE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($credentialPointer)
  $env:ORACLE_CONNECT_STRING = '127.0.0.1:1521/FREEPDB1'
  $env:RESQCITY_JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
  $env:RESQCITY_M8_TEST_PASSWORD = [Guid]::NewGuid().ToString('N')
  $env:RESQCITY_LIVE_E2E_APPROVED = 'yes'
  $env:NODE_OPTIONS = '--max-old-space-size=1024'
  Set-Location $projectRoot
  & $nodeExecutable docs/evidence/m6-m8-functional-e2e/verify-live-flow.cjs
  $flowExit = $LASTEXITCODE
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($credentialPointer)
  $credentialInput.Dispose()
  foreach ($name in $variableNames) { [Environment]::SetEnvironmentVariable($name,$previousValues[$name],'Process') }
  Set-Location $previousLocation
}
exit $flowExit
