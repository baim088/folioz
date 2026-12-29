# Folioz

Folioz adalah aplikasi web lokal untuk mengolah file PDF dan gambar langsung di perangkat sendiri. Seluruh proses berjalan secara lokal tanpa iklan, tanpa batas ukuran file, dan tanpa watermark paksa.

Spesifikasi fitur berada di `PRD-folioz.md` dan acuan token visual berada di `DESIGN.md`.

## Daftar Fitur (24 Alat Aktif)

Folioz memakai arsitektur hybrid agar tetap ringan di mesin harian (target RAM backend idle 40-110 MB dengan `--workers 1`), tanpa LibreOffice, Chromium/Playwright, atau PyTorch.

### Diproses di Browser (Client-Side)
File tidak keluar dari browser karena diolah memakai `pdf-lib`, `pdf.js`, `JSZip`, dan Canvas API:
1. **Merge PDF**: Gabungkan beberapa file PDF dan atur urutannya.
2. **Split PDF**: Pecah PDF berdasarkan interval halaman tetap atau rentang bab kustom.
3. **Extract Pages**: Ambil halaman tertentu menjadi dokumen PDF baru dengan nama file kustom.
4. **Remove Pages**: Hapus halaman yang tidak diperlukan dari PDF.
5. **Organize PDF**: Atur ulang posisi halaman dengan drag-and-drop maupun kontrol tombol.
6. **Rotate PDF**: Putar halaman PDF 90, 180, atau 270 derajat per halaman maupun sekaligus.
7. **Watermark**: Tambah watermark teks (warna, sudut bebas, transparansi, mode tile) atau logo PNG dengan pratinjau langsung.
8. **Page Numbers**: Beri nomor halaman otomatis dengan format, rentang halaman, warna, posisi, dan margin kustom.
9. **Crop PDF**: Potong tepi halaman PDF dengan handle tarik langsung pada pratinjau atau nilai milimeter.
10. **Sign PDF**: Bubuhkan tanda tangan dari file PNG atau kanvas gambar (pilih warna dan ketebalan pena), geser posisi langsung, dan terapkan ke satu atau banyak halaman.
11. **Image to PDF**: Ubah gambar JPG, PNG, atau WebP menjadi PDF dengan rotasi per gambar, ukuran kertas, orientasi, dan margin kustom.
12. **PDF to Image**: Ekspor halaman PDF ke PNG atau JPG dengan pengaturan DPI dan unduh dalam ZIP.

### Diproses di Server Lokal (FastAPI)
Diproses secara lokal pada `127.0.0.1` dengan penghapusan otomatis seluruh file sementara di `tmp/` segera setelah respons selesai dikirim:
13. **Compress PDF**: Perkecil ukuran PDF dengan preset `Ringan`, `Seimbang`, dan `Maksimal`.
14. **Protect PDF**: Enkripsi PDF dengan kata sandi (AES-256) dan opsi izin cetak/salin.
15. **Unlock PDF**: Hapus proteksi kata sandi pada PDF yang Anda miliki.
16. **Compare PDF**: Bandingkan teks dua dokumen PDF per halaman beserta ringkasan perbedaan.
17. **PDF to Word**: Konversi PDF menjadi file `.docx` siap edit.
18. **PDF to Excel**: Ekstrak tabel dari halaman PDF menjadi lembar kerja `.xlsx`.
19. **PDF to Markdown**: Ekstrak isi dokumen PDF ke format teks `.md` beserta pratinjau dan tombol salin.
20. **Extract Images**: Ambil semua gambar tertanam dari PDF dalam arsip `.zip`.
21. **Compress Image**: Perkecil ukuran file gambar JPG, PNG, atau WebP dengan preset dan slider kualitas.
22. **Resize Image**: Ubah dimensi gambar dalam piksel atau skala cepat dengan opsi kunci rasio aspek.
23. **Convert Image**: Ubah format gambar antar JPG, PNG, dan WebP tanpa mengubah resolusi.
24. **Image HD**: Tingkatkan resolusi gambar 2x atau 4x secara lokal memakai binary portable `realesrgan-ncnn-vulkan`.

## Cara Menjalankan di Windows (1-Klik)

Prasyarat: Python 3.11 atau lebih baru.

- **Klik ganda `start.bat`** di folder proyek. Script akan otomatis membuat `venv` dan memasang `requirements.txt` pada pemakaian pertama, menjalankan server di `http://127.0.0.1:8000`, lalu membuka browser.
- **Atau lewat PowerShell:**
  ```powershell
  .\start.ps1
  ```
  Opsi tambahan:
  ```powershell
  .\start.ps1 -Port 8080
  .\start.ps1 -NoBrowser
  ```

## Setup Manual (Windows / Linux / macOS)

1. Buat dan aktifkan virtual environment:

   **Windows (PowerShell):**
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

   **Linux / macOS / WSL:**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

2. Pasang dependency Python:
   ```bash
   pip install -r requirements.txt
   ```

3. Jalankan server FastAPI lokal (satu worker, bind hanya ke localhost):
   ```bash
   uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
   ```

4. Buka `http://127.0.0.1:8000` di browser. Endpoint status tersedia di `GET /api/health`.

## Struktur Folder

```text
folioz/
├── main.py                  # Server FastAPI, seluruh endpoint API, dan mount static/
├── requirements.txt         # Dependency Python ringan
├── start.bat                # Launcher 1-klik Windows (Command Prompt)
├── start.ps1                # Launcher PowerShell dengan opsi -Port dan -NoBrowser
├── PRD-folioz.md            # Spesifikasi fitur dan arsitektur
├── DESIGN.md                # Token visual dan panduan antarmuka
├── bin/
│   └── realesrgan/          # Binary portable realesrgan-ncnn-vulkan + models/ (opsional, diabaikan Git)
├── services/
│   ├── temp_files.py        # Helper file sementara dan auto-cleanup tmp/
│   ├── pdf_compress.py      # Kompresi PDF (Ghostscript opsional + fallback PyMuPDF/pikepdf)
│   ├── pdf_security.py      # Enkripsi dan dekripsi PDF (AES-256 via pikepdf)
│   ├── pdf_compare.py       # Perbandingan teks PDF per halaman
│   ├── pdf_convert.py       # Konversi PDF ke Markdown, Word, Excel, dan ekstrak gambar
│   └── image_tools.py       # Resize/kompres gambar (Pillow) dan wrapper Image HD
├── static/
│   ├── index.html           # Shell UI dan konfigurasi Tailwind
│   ├── styles.css           # Token visual dan komponen antarmuka
│   ├── app.js               # Router, registry 24 alat, dan helper client-side bersama
│   └── tools/               # 13 modul JS modular untuk seluruh 24 alat
└── tmp/                     # Folder sementara proses backend (dibersihkan otomatis, diabaikan Git)
```

## Binary Eksternal Opsional

Seluruh alat inti berjalan langsung hanya dengan `requirements.txt`. Dua binary eksternal berikut bersifat opsional:

1. **Real-ESRGAN NCNN Vulkan (untuk alat `Image HD`):**
   - Unduh paket portable `realesrgan-ncnn-vulkan` dari rilis resmi GitHub.
   - Letakkan `realesrgan-ncnn-vulkan.exe` (atau `realesrgan-ncnn-vulkan` di Linux/macOS) beserta folder `models/` di dalam `bin/realesrgan/`.
   - Jika belum dipasang, alat `Image HD` tetap menampilkan petunjuk pemasangan yang jelas tanpa mengganggu 23 alat lainnya.

2. **Ghostscript (opsional untuk `Compress PDF`):**
   - Jika `gswin64c` atau `gs` tersedia di PATH, `Compress PDF` memakainya untuk kompresi ekstra.
   - Jika tidak terpasang, Folioz otomatis memakai fallback internal (`PyMuPDF + pikepdf`) tanpa error.
