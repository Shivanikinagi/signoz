param(
  [switch]$Demo,
  [switch]$Stop
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Start-Service($name, $workdir, $command) {
  $log = Join-Path $root "logs\$name.log"
  New-Item -ItemType Directory -Force -Path (Join-Path $root "logs") | Out-Null
  $proc = Start-Process -NoNewWindow -PassThru -FilePath "cmd.exe" -ArgumentList "/c", "$command > `"$log`" 2>&1" -WorkingDirectory $workdir
  Write-Host "  [$name] started (PID: $($proc.Id))"
  return $proc
}

if ($Stop) {
  Write-Host "=== Stopping all services ==="
  Get-Process -Id (Get-NetTCPConnection -LocalPort 4002 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process -Id (Get-NetTCPConnection -LocalPort 4001 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process -Id (Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process -Id (Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Write-Host "  All services stopped"
  return
}

Write-Host "=== Engineering Context Graph ==="
Write-Host "Starting services..."
Write-Host ""

$procs = @()

$procs += Start-Service "correlation" $root\correlation-engine "node index.js"
Start-Sleep 1
$procs += Start-Service "ingestion" $root\ingestion "node server.js"
Start-Sleep 1
$procs += Start-Service "demo-app" $root\demo-app "node -r ./instrumentation.js server.js"
Start-Sleep 1
$procs += Start-Service "frontend" $root\frontend-panel "npx vite --host"

Start-Sleep 3

Write-Host ""
Write-Host "=== Service URLs ==="
Write-Host "  Context Graph UI:    http://localhost:3001"
Write-Host "  Demo App (healthy):  http://localhost:4000/checkout"
Write-Host "  Demo App (slow):     http://localhost:4000/checkout?slow=true"
Write-Host "  Ingestion API:       http://localhost:4001/health"
Write-Host "  Correlation API:     http://localhost:4002/health"
Write-Host ""

if ($Demo) {
  Write-Host "=== Running demo scenario ==="
  Start-Sleep 2
  node "$root\demo-scripts\prepare.js"
  node "$root\demo-scripts\break.js"
}
