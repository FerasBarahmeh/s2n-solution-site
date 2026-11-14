# Run on your Windows PC (in the B360 folder) to create b360.tar.gz for upload:
#   powershell -ExecutionPolicy Bypass -File deploy\package.ps1
# Packs every project file git knows about (no node_modules, public, .cache, .env*).
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$list = Join-Path $env:TEMP 'b360-files.txt'
git ls-files --cached --others --exclude-standard | Where-Object { $_ -notmatch '\.pdf$' } | Set-Content -Encoding ascii $list
tar -czf b360.tar.gz -T $list
Remove-Item $list
Write-Host ("Created b360.tar.gz ({0:N0} KB)" -f ((Get-Item b360.tar.gz).Length / 1KB))
