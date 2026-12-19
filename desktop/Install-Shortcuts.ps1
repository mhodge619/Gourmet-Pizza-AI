# Puts two icons on your Windows desktop:
#   "Pizza Dashboard"  - the staff dashboard
#   "Call Eric"        - the customer ordering screen
# Run it again any time (it just replaces the two icons). Delete the icons to remove them.
$ErrorActionPreference = "Stop"
$launcher = Join-Path $PSScriptRoot "Start-GourmetPizza.ps1"
$icon = Join-Path $PSScriptRoot "gourmet-pizza.ico"
$desktop = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell

function New-AppShortcut([string]$name, [string]$page, [string]$about) {
  $link = $shell.CreateShortcut((Join-Path $desktop "$name.lnk"))
  $link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
  # Bypass applies only to this one launcher run; it doesn't change your computer's settings.
  $link.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`" -Page $page"
  $link.WorkingDirectory = Split-Path -Parent $PSScriptRoot
  $link.IconLocation = $icon
  $link.Description = $about
  $link.Save()
  Write-Host "Added '$name' to your desktop."
}

New-AppShortcut "Pizza Dashboard" "dashboard" "Gourmet Pizza AI staff dashboard (local demo)"
New-AppShortcut "Call Eric" "call" "Gourmet Pizza AI ordering screen (local demo)"
