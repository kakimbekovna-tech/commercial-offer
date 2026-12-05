# Dump Postgres from the docker-compose `db` service into ./backups/
# and delete dumps older than 14 days. Windows-native companion to backup-db.sh.
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
if (-not $RootDir) { $RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path }
$BackupDir = Join-Path $RootDir "backups"
$ServiceName = "db"
$RetentionDays = 14

Set-Location $RootDir

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "docker is required"
}

$EnvFile = Join-Path $RootDir ".env"
$PostgresUser = "app"
$PostgresDb = "proposals_db"
if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*POSTGRES_USER\s*=\s*(.+)\s*$') { $PostgresUser = $Matches[1].Trim().Trim('"') }
    if ($_ -match '^\s*POSTGRES_DB\s*=\s*(.+)\s*$') { $PostgresDb = $Matches[1].Trim().Trim('"') }
  }
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$OutFile = Join-Path $BackupDir "proposals_db_$Stamp.sql.gz"

Write-Host "[backup] Dumping $PostgresDb from compose service '$ServiceName'..."
# gzip inside the container so Windows hosts do not need gzip.exe.
# Capture binary stdout via Process (Windows PowerShell 5 has no -AsByteStream).
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = "docker"
$psi.Arguments = "compose exec -T $ServiceName sh -c `"pg_dump -U $PostgresUser -d $PostgresDb --clean --if-exists | gzip -c`""
$psi.WorkingDirectory = $RootDir
$psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.CreateNoWindow = $true
$proc = New-Object System.Diagnostics.Process
$proc.StartInfo = $psi
[void]$proc.Start()
$fs = [System.IO.File]::Open($OutFile, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
try {
  $proc.StandardOutput.BaseStream.CopyTo($fs)
} finally {
  $fs.Close()
}
$stderr = $proc.StandardError.ReadToEnd()
$proc.WaitForExit()
if ($proc.ExitCode -ne 0) {
  Remove-Item $OutFile -Force -ErrorAction SilentlyContinue
  Write-Error "[backup] docker compose failed (exit $($proc.ExitCode)): $stderr"
}

$Length = (Get-Item $OutFile).Length
if ($Length -lt 100) {
  Remove-Item $OutFile -Force
  Write-Error "[backup] Dump looks empty ($Length bytes). Is the db container running? $stderr"
}

Write-Host "[backup] Wrote $OutFile ($Length bytes)"

$Cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "proposals_db_*.sql.gz" -ErrorAction SilentlyContinue |
  Where-Object { $_.LastWriteTime -lt $Cutoff } |
  ForEach-Object {
    Write-Host "[backup] Removing old dump $($_.Name)"
    Remove-Item $_.FullName -Force
  }

Write-Host "[backup] Done."
