# Installs Orb as a person would, starts it and removes it again. Only for the
# clean Windows of GitHub Actions: it deletes the data of Orb.
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { throw 'This would delete the Orb of this computer.' }

$folder = "$env:LOCALAPPDATA\Orb"
$data = "$env:APPDATA\local.sinyal"
$autostart = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Orb'

function Assert-That($truth, $what) {
  if (-not $truth) { throw "Not true: $what" }
  Write-Output "ok: $what"
}

$setup = Start-Process ./Orb-setup.exe '/S' -Wait -PassThru
Assert-That ($setup.ExitCode -eq 0) 'the installer ends without an error'
Assert-That (Test-Path "$folder\orb.exe") 'the app is in its folder'
Assert-That (Test-Path $entry) 'Windows lists it among the installed apps'
Get-ItemProperty $entry | Format-List DisplayName, DisplayVersion, Publisher, EstimatedSize

$app = Start-Process "$folder\orb.exe" -PassThru
Start-Sleep 20
Assert-That (-not $app.HasExited) 'the app is still running after 20 seconds'
Assert-That (Test-Path "$data\sinyal.db") 'it made its database'
Assert-That (Get-Process msedgewebview2 -ErrorAction SilentlyContinue) 'its window has loaded'
Assert-That ((Get-ItemProperty $autostart).Orb) 'it starts with Windows'
Get-ChildItem $data -Recurse -Filter *.log | Get-Content

$outside = Get-NetTCPConnection -OwningProcess $app.Id -ErrorAction SilentlyContinue |
  Where-Object RemoteAddress -NotIn '127.0.0.1', '::1', '0.0.0.0', '::'
Assert-That (-not $outside) 'the app itself has no connection to the internet'

Stop-Process $app
Start-Sleep 3
Start-Process "$folder\uninstall.exe" '/S' -Wait
Start-Sleep 8
Assert-That (-not (Test-Path "$folder\orb.exe")) 'the app is gone'
Assert-That (-not (Test-Path $entry)) 'Windows does not list it any more'
Assert-That (-not (Get-ItemProperty $autostart).Orb) 'it does not start with Windows any more'
Assert-That (Test-Path "$data\sinyal.db") 'what was written in Orb is kept'
