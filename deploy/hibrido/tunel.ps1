param([Parameter(Mandatory=$true)][string]$Destino)
$ErrorActionPreference = "Stop"
if ($Destino -notmatch '^[a-zA-Z0-9_]+@[a-zA-Z0-9.-]+$') { throw "Use usuario@servidor." }
while ($true) {
  & ssh -NT -o BatchMode=yes -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=20 -o ServerAliveCountMax=3 -R 127.0.0.1:15433:127.0.0.1:15432 -R 127.0.0.1:13100:127.0.0.1:3100 $Destino
  Start-Sleep -Seconds 15
}
