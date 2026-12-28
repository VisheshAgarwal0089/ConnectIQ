param([switch]$NoBrowser)

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    docker compose up -d
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose could not start. Make sure Docker Desktop is running.' }

    docker compose exec -T db psql -U connectiq -d connectiq -v ON_ERROR_STOP=1 -f /tmp/03_demo_admin.sql
    if ($LASTEXITCODE -ne 0) { throw 'The sample admin data could not be loaded into PostgreSQL.' }

    docker compose restart app
    if ($LASTEXITCODE -ne 0) { throw 'The ConnectIQ app could not be restarted.' }

    $ready = $false
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
        try {
            $health = Invoke-RestMethod -Uri 'http://localhost:3000/api/health' -TimeoutSec 3
            if ($health.status -eq 'ok' -and $health.database -eq 'connected') {
                $ready = $true
                break
            }
        } catch {
            Start-Sleep -Seconds 2
        }
    }
    if (-not $ready) { throw 'ConnectIQ did not become healthy at http://localhost:3000. Check `docker compose logs app db`.' }

    Write-Host 'ConnectIQ is ready: http://localhost:3000' -ForegroundColor Green
    Write-Host 'Sample account: Alex Morgan · ConnectIQ Demo Administrator · profile ID 1'
    if (-not $NoBrowser) { Start-Process 'http://localhost:3000' }
} finally {
    Pop-Location
}
