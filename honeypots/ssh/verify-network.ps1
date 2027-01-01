param(
  [string]$DatabaseAddress,
  [int]$DatabasePort = 5432
)

$ErrorActionPreference = 'Stop'
$probeName = 'haas-isolation-probe-' + [guid]::NewGuid().ToString('N')
$probeCreated = $false
Push-Location (Join-Path $PSScriptRoot '../..')
try {
  $forwarderId = docker compose ps -q forwarder
  if ($LASTEXITCODE -ne 0 -or !$forwarderId) { throw 'Start the Compose stack first.' }
  $networks = docker inspect $forwarderId --format '{{json .NetworkSettings.Networks}}' | ConvertFrom-Json
  $network = $networks.PSObject.Properties.Name | Select-Object -First 1
  if (!$network) { throw 'Forwarder network not found.' }
  $null = docker run -d --name $probeName --network $network python:3.12-alpine python -m http.server 8080
  if ($LASTEXITCODE -ne 0) { throw 'Could not start the temporary network probe.' }
  $probeCreated = $true
  $probeIp = docker inspect $probeName --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
  Start-Sleep -Seconds 2

  $targets = @(@{ name = 'platform probe'; host = $probeIp; port = 8080 },
               @{ name = 'internet'; host = '1.1.1.1'; port = 443 })
  if ($DatabaseAddress) {
    $targets += @{ name = 'database'; host = $DatabaseAddress; port = $DatabasePort }
  }
  $json = ConvertTo-Json -InputObject $targets -Compress
  $data = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json))
  $code = @"
import base64,json,socket
targets=json.loads(base64.b64decode('$data'))
results={}
for target in targets:
    try:
        with socket.create_connection((target['host'],target['port']),timeout=3):
            results[target['name']]=True
    except OSError:
        results[target['name']]=False
print(json.dumps(results))
"@
  $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($code))
  $expression = "exec(__import__('base64').b64decode('$encoded'))"
  $control = docker compose exec -T forwarder python -c $expression | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw 'Forwarder probe failed.' }
  $decoy = docker compose exec -T cowrie /cowrie/cowrie-env/bin/python3 -c $expression | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw 'Cowrie probe failed.' }
  foreach ($target in $targets) {
    $name = $target.name
    Write-Output "$name - forwarder reachable: $($control.$name), Cowrie reachable: $($decoy.$name)"
    if (!$control.$name) { throw "Control could not reach $name. Isolation test is inconclusive." }
    if ($decoy.$name) { throw "Cowrie reached $name. Stop the stack and inspect the firewall." }
  }
} finally {
  if ($probeCreated) { $null = docker rm -f $probeName }
  Pop-Location
}
