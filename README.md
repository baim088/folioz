# Folioz

Folioz adalah aplikasi web pribadi untuk mengolah file PDF dan gambar secara lokal. Seluruh pemrosesan berjalan di mesin pengguna tanpa iklan, tanpa batas ukuran file, dan tanpa watermark paksa.

Spesifikasi fitur lengkap berada di `PRD-folioz.md`, dan acuan token visual berada di `DESIGN.md`.

## Arsitektur Hybrid

Folioz membagi beban kerja berdasarkan kebutuhan komputasi agar tetap ringan di mesin harian (target RAM backend saat idle: 40-110 MB dengan mode `--workers 1`):

- **Client-side (Browser):** Tugas PDF dasar dan konversi ringan (Merge, Split, Organize/Rotate, Watermark/Page Numbers/Crop, Sign PDF, Image ke PDF, PDF ke Image, serta resize/convert gambar) diproses langsung di browser menggunakan `pdf-lib`, `pdf.js`, `JSZip`, dan Canvas API tanpa mengunggah file ke server.
- **Backend lokal (FastAPI):** Tugas yang membutuhkan engine khusus (Compress PDF, Protect/Unlock, Compare, PDF ke Markdown/Word/Excel, Extract Images, dan Image HD Upscaler) diproses di Python/FastAPI dengan dependency ringan serta binary eksternal terpisah (`ghostscript`, `qpdf`, dan `realesrgan-ncnn-vulkan`).

Proyek ini menghindari dependency berat seperti LibreOffice, Playwright/Chromium, dan PyTorch.

## Struktur Folder

```text
folioz/
├── main.py                  # Entry point FastAPI, endpoint /api/health, dan mount static/
├── requirements.txt         # Dependency Python ringan
├── PRD-folioz.md            # Spesifikasi fitur, API, dan roadmap
├── DESIGN.md                # Token visual dan panduan UI
├── bin/
│   └── realesrgan/          # Binary portable realesrgan-ncnn-vulkan dan folder models/ (diabaikan Git)
├── services/                # Modul backend untuk pengolahan PDF dan gambar
├── static/                  # Asset frontend (index.html, app.js)
│   └── tools/               # Modul JS client-side per tool
└── tmp/                     # Direktori file sementara saat proses backend (diabaikan Git)
```

## Setup Awal di Lokal

Prasyarat: Python 3.11 atau lebih baru.

1. Buat dan aktifkan virtual environment:

   **Linux / macOS / WSL:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

   **Windows (PowerShell):**
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

2. Pasang dependency Python:
   ```bash
   pip install -r requirements.txt
   ```

3. Jalankan server FastAPI secara lokal (terikat ke `127.0.0.1` dengan satu worker):
   ```bash
   uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1 --reload
   ```

4. Verifikasi health check:
   ```bash
   curl http://127.0.0.1:8000/api/health
   ```
   Respons yang diharapkan:
   ```json
   {"status": "ok", "service": "folioz"}
   ```

## Catatan Binary Eksternal (Untuk Fase Lanjutan)

Pada tahap setup awal ini, binary eksternal belum dibutuhkan untuk menjalankan server. Untuk fitur di fase berikutnya:

- `ghostscript` (`gs`) untuk kompresi PDF.
- `qpdf` untuk enkripsi/dekripsi PDF dan optimasi struktur.
- `realesrgan-ncnn-vulkan` beserta folder `models/` diletakkan di `bin/realesrgan/` untuk fitur Image HD. Binary dan model tidak ikut di-commit ke Git.
