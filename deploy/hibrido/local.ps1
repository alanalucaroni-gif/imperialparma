param([switch]$Backup, [switch]$Atualizar)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$base = Join-Path $env:LOCALAPPDATA "ImperialParma"
New-Item -ItemType Directory -Force $base | Out-Null
$arquivo = Join-Path $base 'servidor.env'
function NovaChave {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
}
function ExecutarCompose {
  & docker compose --env-file $arquivo -f compose.yml @args
  if ($LASTEXITCODE -ne 0) { throw "Falha ao executar Docker Compose." }
}
if ($Backup) {
  if (!(Test-Path $arquivo)) { throw 'Instalação não encontrada.' }
  $nome = 'imperial-' + (Get-Date -Format yyyyMMdd-HHmmss) + '.dump'
  ExecutarCompose exec -T banco pg_dump -U imperial -d imperial_erp -Fc -f "/tmp/$nome"
  ExecutarCompose exec -T banco pg_restore -l "/tmp/$nome" | Out-Null
  ExecutarCompose cp "banco:/tmp/$nome" (Join-Path $base $nome)
  ExecutarCompose exec -T banco rm "/tmp/$nome"
  Write-Host "Backup salvo em $base"
  return
}
if (!(Test-Path $arquivo)) {
  $keys = 'DB_KEY','REPL_KEY','ACCESS_KEY','REFRESH_KEY','READ_KEY' | ForEach-Object { "$_=$(NovaChave)" }
  $keys | Set-Content -Encoding ascii $arquivo
}
if ($Atualizar) { ExecutarCompose up -d --build --wait } else { ExecutarCompose up -d --wait }
$existe = ExecutarCompose exec -T erp node verificar.mjs
if ($existe -eq "novo") {
  $env:ADMIN_PASSWORD = NovaChave
  try {
    ExecutarCompose exec -T -e ADMIN_PASSWORD erp npm run db:seed
    Write-Host "Acesso inicial admin@imperial.local"
    Write-Host "Guarde a senha em um gerenciador de senhas: $env:ADMIN_PASSWORD"
  } finally { Remove-Item Env:ADMIN_PASSWORD }
}
$desktop = [Environment]::GetFolderPath('Desktop')
Set-Content -Path (Join-Path $desktop 'Imperial Parma.url') -Value "[InternetShortcut]`r`nURL=http://localhost:3100" -Encoding ascii
Start-Process 'http://localhost:3100'
