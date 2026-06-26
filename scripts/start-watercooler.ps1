# Start WaterCooler backend + frontend in new terminal windows
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

& (Join-Path $PSScriptRoot "stop-watercooler.ps1")

$backendDir = Join-Path $ProjectRoot "backend"
$frontendDir = Join-Path $ProjectRoot "frontend"

if (-not (Test-Path (Join-Path $backendDir ".venv\Scripts\uvicorn.exe"))) {
    Write-Host "ERROR: Missing backend venv. Run: python -m venv .venv; pip install -r requirements.txt" -ForegroundColor Red
    exit 1
}

Write-Host "Starting backend (8000) and frontend (5173)..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$backendDir'; .\.venv\Scripts\uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
)

Start-Sleep -Seconds 2

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$frontendDir'; npm run dev"
)

Write-Host ""
Write-Host "Ready:" -ForegroundColor Green
Write-Host "  App:  http://localhost:5173"
Write-Host "  API:  http://localhost:8000"
Write-Host "  LAN:  use your machine IP on port 5173 for mobile"
