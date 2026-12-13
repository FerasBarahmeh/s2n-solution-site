# Run on your Windows PC (in the S2N folder) to create s2n.tar.gz for upload:
#   powershell -ExecutionPolicy Bypass -File deploy\package.ps1
# Packs every project file git knows about (no node_modules, public, .cache, .env*).
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$list = Join-Path $env:TEMP 's2n-files.txt'
git ls-files --cached --others --exclude-standard | Where-Object { $_ -notmatch '\.pdf$' } | Set-Content -Encoding ascii $list
tar -czf s2n.tar.gz -T $list
Remove-Item $list
Write-Host ("Created s2n.tar.gz ({0:N0} KB)" -f ((Get-Item s2n.tar.gz).Length / 1KB))
