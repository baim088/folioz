@echo off
setlocal
cd /d "%~dp0"

set "PORT=8000"
set "UVICORN=venv\Scripts\uvicorn.exe"

if not exist "%UVICORN%" (
    echo [Folioz] Virtual environment belum ditemukan. Menyiapkan venv...
    where python >nul 2>&1
    if errorlevel 1 (
        echo [Folioz] Python tidak ditemukan di PATH. Pasang Python 3.11+ terlebih dahulu.
        pause
        exit /b 1
    )
    python -m venv venv
    if errorlevel 1 (
        echo [Folioz] Gagal membuat virtual environment.
        pause
        exit /b 1
    )
    echo [Folioz] Memasang dependency dari requirements.txt...
    venv\Scripts\pip.exe install -r requirements.txt
    if errorlevel 1 (
        echo [Folioz] Gagal memasang dependency Python.
        pause
        exit /b 1
    )
)

echo [Folioz] Menjalankan server lokal di http://127.0.0.1:%PORT%
echo [Folioz] Tekan Ctrl+C di jendela ini untuk menghentikan server.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:%PORT%"
"%UVICORN%" main:app --host 127.0.0.1 --port %PORT% --workers 1
endlocal
