param(
  [int]$Port = 8000,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$uvicornPath = Join-Path $PSScriptRoot "venv\Scripts\uvicorn.exe"
$pipPath = Join-Path $PSScriptRoot "venv\Scripts\pip.exe"

if (-not (Test-Path $uvicornPath)) {
  Write-Host "[Folioz] Virtual environment belum ditemukan. Menyiapkan venv..."
  if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Error "Python tidak ditemukan di PATH. Pasang Python 3.11+ terlebih dahulu."
    exit 1
  }
  & python -m venv venv
  Write-Host "[Folioz] Memasang dependency dari requirements.txt..."
  & $pipPath install -r requirements.txt
}

$url = "http://127.0.0.1:$Port"
Write-Host "[Folioz] Menjalankan server lokal di $url"
Write-Host "[Folioz] Tekan Ctrl+C untuk menghentikan server."

if (-not $NoBrowser) {
  Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "timeout /t 2 /nobreak >nul & start $url" -WindowStyle Hidden
}

& $uvicornPath main:app --host 127.0.0.1 --port $Port --workers 1
