# WaterCooler — Docker (mata uvicorn/vite locales y levanta contenedores)
$ErrorActionPreference = "SilentlyContinue"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

Write-Host "Deteniendo procesos locales (si hay)..." -ForegroundColor Yellow
& (Join-Path $PSScriptRoot "stop-watercooler.ps1")

Set-Location $ProjectRoot

if (-not (Test-Path "backend\.env")) {
    Write-Host "Copiá backend\.env.example a backend\.env y configurá APP_BASE_URL" -ForegroundColor Red
    exit 1
}

Write-Host "Construyendo y levantando Docker..." -ForegroundColor Cyan
docker compose down
docker compose up --build -d

if ($LASTEXITCODE -ne 0) {
    Write-Host "Falló docker compose. ¿Tenés Docker Desktop corriendo?" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "WaterCooler en Docker:" -ForegroundColor Green
Write-Host "  App:  http://localhost:5173"
Write-Host "  API:  http://localhost:8000/health"
Write-Host ""
Write-Host "Logs: docker compose logs -f"
Write-Host "Bajar: docker compose down"
