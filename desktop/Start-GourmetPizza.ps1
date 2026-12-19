# Opens Gourmet Pizza AI in its own app window (no address bar or tabs).
# Starts the local app first if it isn't already running. Everything stays on this computer (localhost).
#   -Page dashboard   staff dashboard (default)
#   -Page call        the customer "Call Eric" screen
param([ValidateSet("dashboard", "call")] [string]$Page = "dashboard")

$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $PSScriptRoot
$port = 3000
$url = "http://localhost:$port/$Page"

function Test-AppRunning {
  try { Invoke-WebRequest "http://localhost:$port/" -UseBasicParsing -TimeoutSec 2 | Out-Null; return $true }
  catch { return $false }
}

# Rebuild only when code or menu data changed since the last build, because a build takes a minute.
function Test-BuildNeeded {
  $buildId = Join-Path $project ".next\BUILD_ID"
  if (-not (Test-Path $buildId)) { return $true }
  $built = (Get-Item $buildId).LastWriteTime
  $folders = "src", "data\restaurant", "public" | ForEach-Object { Join-Path $project $_ } | Where-Object { Test-Path $_ }
  $newer = Get-ChildItem $folders -Recurse -File | Where-Object { $_.LastWriteTime -gt $built } | Select-Object -First 1
  return [bool]$newer
}

# The app server this launcher started earlier, if it is still running (null otherwise).
function Get-AppServer {
  $listen = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $listen) { return $null }
  $node = Get-CimInstance Win32_Process -Filter "ProcessId=$($listen.OwningProcess)"
  if ($node -and $node.CommandLine -like "*scripts/next.mjs start*") { return $node }
  return $null
}

# A server started before the latest changes keeps serving the old menu, so restart it.
function Stop-StaleServer {
  $node = Get-AppServer
  if (-not $node) { return }
  $started = (Get-Process -Id $node.ProcessId).StartTime
  $buildId = Join-Path $project ".next\BUILD_ID"
  $rebuilt = (Test-Path $buildId) -and (Get-Item $buildId).LastWriteTime -gt $started
  if (-not ($rebuilt -or (Test-BuildNeeded))) { return }
  Write-Host "The menu or app changed since it started. Restarting it..." -ForegroundColor Yellow
  $window = Get-CimInstance Win32_Process -Filter "ProcessId=$($node.ParentProcessId)"
  Stop-Process -Id $node.ProcessId -Force
  # Also close its old "close this window to stop the app" window.
  if ($window -and $window.CommandLine -like "*close this window to stop the app*") {
    Stop-Process -Id $window.ProcessId -Force -ErrorAction SilentlyContinue
  }
  $deadline = (Get-Date).AddSeconds(15)
  while ((Test-AppRunning) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 300 }
}

function Find-Edge {
  $paths = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
           "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  return $paths | Where-Object { Test-Path $_ } | Select-Object -First 1
}

Stop-StaleServer
if (-not (Test-AppRunning)) {
  Write-Host "Starting Gourmet Pizza AI..." -ForegroundColor Green
  Set-Location $project
  if (Test-BuildNeeded) {
    Write-Host "Preparing the app (about a minute, only after changes)..."
    npm run build
    if ($LASTEXITCODE -ne 0) { Write-Host "The build failed. See the messages above." -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }
  }
  # The server runs in its own small window. Closing that window stops the app.
  $server = "`$host.UI.RawUI.WindowTitle = 'Gourmet Pizza AI - close this window to stop the app'; " +
            "Set-Location '$project'; node scripts/next.mjs start -p $port --hostname localhost"
  Start-Process powershell -ArgumentList "-NoExit", "-Command", $server -WindowStyle Minimized

  $deadline = (Get-Date).AddSeconds(60)
  while (-not (Test-AppRunning)) {
    if ((Get-Date) -gt $deadline) { Write-Host "The app didn't start. Open the minimized server window to see why." -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }
    Start-Sleep -Milliseconds 500
  }
}

$edge = Find-Edge
if ($edge) { Start-Process $edge "--app=$url" }
else { Start-Process $url }  # no Edge: open in the default browser instead
