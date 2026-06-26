# Stop WaterCooler dev processes (uvicorn, vite, Telegram lock)
$ErrorActionPreference = "SilentlyContinue"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ProjectEscaped = [regex]::Escape($ProjectRoot)

Write-Host "Stopping WaterCooler..." -ForegroundColor Yellow

foreach ($port in @(8000, 5173)) {
    Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
        ForEach-Object {
            $pid = $_.OwningProcess
            if ($pid -and $pid -ne 0) {
                Write-Host "  Port $port -> PID $pid"
                Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            }
        }
}

Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" |
    Where-Object { $_.CommandLine -match "uvicorn app\.main:app|$ProjectEscaped\\backend" } |
    ForEach-Object {
        Write-Host "  Python $($_.ProcessId): uvicorn"
        Stop-Process -Id $_.ProcessId -Force
    }

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -match "vite|$ProjectEscaped\\frontend" } |
    ForEach-Object {
        Write-Host "  Node $($_.ProcessId): vite"
        Stop-Process -Id $_.ProcessId -Force
    }

$lockFile = Join-Path $ProjectRoot "backend\uploads\.telegram_poller.lock"
if (Test-Path $lockFile) {
    Remove-Item $lockFile -Force
    Write-Host "  Telegram lock removed"
}

Start-Sleep -Seconds 2
Write-Host "WaterCooler stopped." -ForegroundColor Green
