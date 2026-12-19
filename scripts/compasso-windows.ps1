# Atalho antigo. O instalador do Windows agora é scripts/orbit-windows.ps1.
param([string]$Comando = '', [string]$Backup = '')
Write-Warning 'scripts/compasso-windows.ps1 agora aponta para scripts/orbit-windows.ps1.'
& (Join-Path $PSScriptRoot 'orbit-windows.ps1') -Comando $Comando -Backup $Backup
exit $LASTEXITCODE
