# Folioz

Folioz adalah aplikasi web lokal untuk mengolah file PDF dan gambar langsung di perangkat sendiri. Aplikasi ini dirancang ringan, bekerja 100% offline setelah terpasang, dan memproses seluruh file secara lokal tanpa mengunggahnya ke server eksternal.

## Ringkasan Utama

- **24 alat aktif** untuk mengelola, mengedit, mengonversi, mengamankan PDF, serta mengolah gambar.
- **Arsitektur hybrid:** 12 alat berjalan langsung di browser (client-side) dan 12 alat berat berjalan di server lokal FastAPI (`127.0.0.1`).
- **100% offline:** Seluruh library frontend dan font (`Inter` serta `JetBrains Mono`) sudah dibundel di `static/vendor/` tanpa bergantung pada CDN.
- **Mode Terang & Mode Gelap:** Tersedia tombol ganti tema di navbar yang menyimpan pilihan di browser dan otomatis mengikuti tema sistem operasi.
- **Ringan di RAM & bersih di disk:** Memakai lazy import dan isolasi subprocess untuk tugas PDF berat, serta menghapus otomatis file sementara di `tmp/` setiap proses selesai.

## Daftar Fitur (24 Alat)

### Diproses di Browser (Client-Side)

File diolah langsung di memori browser memakai `pdf-lib`, `pdf.js`, `JSZip`, dan Canvas API:

| Alat              | Fungsi                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| **Merge PDF**     | Menggabungkan beberapa file PDF dan mengatur urutan dokumen.                                                |
| **Split PDF**     | Memecah satu PDF berdasarkan interval halaman tetap atau rentang kustom.                                    |
| **Extract Pages** | Mengambil halaman tertentu menjadi dokumen PDF baru dengan nama file kustom.                                |
| **Remove Pages**  | Menghapus halaman yang tidak diperlukan dari dokumen PDF.                                                   |
| **Organize PDF**  | Mengatur ulang posisi halaman dengan drag-and-drop maupun tombol kontrol.                                   |
| **Rotate PDF**    | Memutar halaman PDF 90, 180, atau 270 derajat per halaman maupun sekaligus.                                 |
| **Watermark**     | Menambahkan watermark teks (warna, sudut, transparansi, mode tile) atau logo PNG dengan pratinjau langsung. |
| **Page Numbers**  | Memberi nomor halaman otomatis dengan format, rentang halaman, warna, posisi, dan margin kustom.            |
| **Crop PDF**      | Memotong tepi halaman PDF lewat handle langsung pada pratinjau atau input milimeter.                        |
| **Sign PDF**      | Membubuhkan tanda tangan dari file PNG atau kanvas gambar ke satu atau banyak halaman.                      |
| **Image to PDF**  | Mengubah gambar JPG, PNG, atau WebP menjadi PDF dengan opsi rotasi, ukuran kertas, orientasi, dan margin.   |
| **PDF to Image**  | Mengekspor halaman PDF ke PNG atau JPG dengan pengaturan DPI dan unduhan ZIP.                               |

### Diproses di Server Lokal (FastAPI)

Diproses secara lokal pada `127.0.0.1` tanpa mengunggah file ke internet:

| Alat                | Fungsi                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| **Compress PDF**    | Mengecilkan ukuran file PDF dengan preset `Kompresi Ringan`, `Seimbang`, dan `Kompresi Maksimal`.      |
| **Protect PDF**     | Mengunci dokumen PDF dengan enkripsi kata sandi AES-256.                                               |
| **Unlock PDF**      | Menghapus proteksi kata sandi dari dokumen PDF yang Anda miliki.                                       |
| **Compare PDF**     | Membandingkan teks dua dokumen PDF per baris beserta ringkasan penambahan, penghapusan, dan kesamaan.  |
| **PDF to Word**     | Mengonversi file PDF menjadi dokumen `.docx`.                                                          |
| **PDF to Excel**    | Mengekstrak tabel dari halaman PDF menjadi lembar kerja `.xlsx`.                                       |
| **PDF to Markdown** | Mengekstrak isi dokumen PDF ke format teks `.md` dengan pratinjau dan tombol salin.                    |
| **Extract Images**  | Mengambil seluruh gambar tertanam di dalam PDF menjadi arsip `.zip`.                                   |
| **Compress Image**  | Mengecilkan ukuran file gambar JPG, PNG, atau WebP dengan preset dan pengatur kualitas.                |
| **Resize Image**    | Mengubah dimensi gambar dalam piksel atau skala cepat dengan opsi kunci rasio aspek.                   |
| **Convert Image**   | Mengubah format gambar antar JPG, PNG, dan WebP tanpa mengubah resolusi.                               |
| **Image HD**        | Meningkatkan resolusi gambar 2x atau 4x secara lokal memakai binary portable `realesrgan-ncnn-vulkan`. |

## Persyaratan Sistem & Dependensi

- **Python:** versi 3.11 atau lebih baru.
- **Browser modern:** Chrome, Edge, Firefox, atau Safari versi terbaru.
- **Dependensi Python (`requirements.txt`):** `fastapi`, `uvicorn[standard]`, `python-multipart`, `pypdf`, `pikepdf`, `PyMuPDF`, `pymupdf4llm`, `pdf2docx`, `pdfplumber`, `openpyxl`, `Pillow`, dan `img2pdf`.
- **Tanpa dependensi berat:** Tidak membutuhkan LibreOffice, Chromium/Playwright, atau PyTorch.

## Instalasi & Cara Menjalankan

### Cara Cepat di Windows (1-Klik)

Pastikan Python 3.11+ sudah tersedia di `PATH`, lalu jalankan salah satu cara berikut dari folder proyek:

1. **Klik ganda `start.bat`**
   - Pada pemakaian pertama, skrip otomatis membuat `venv` dan memasang paket dari `requirements.txt`.
   - Server dijalankan di `http://127.0.0.1:8000` lalu browser dibuka secara otomatis.
2. **Atau lewat PowerShell (`start.ps1`):**
   ```powershell
   .\start.ps1
   ```
   Opsi tambahan:
   ```powershell
   .\start.ps1 -Port 8080
   .\start.ps1 -NoBrowser
   ```

Tekan `Ctrl+C` pada jendela terminal untuk menghentikan server.

### Setup Manual (Windows / Linux / macOS)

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

2. Pasang dependensi Python:

   ```bash
   pip install -r requirements.txt
   ```

3. Jalankan server FastAPI lokal (satu worker, hanya bisa diakses dari perangkat sendiri):

   ```bash
   uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
   ```

4. Buka `http://127.0.0.1:8000` di browser.

## Cara Menggunakan

1. Pilih alat dari halaman beranda, kolom pencarian, filter kategori, atau menu **Semua Alat** di navbar.
2. Pilih file lewat tombol unggah atau tarik dan lepas (drag-and-drop) langsung ke area halaman.
3. Atur opsi di panel kanan sambil melihat pratinjau di area utama (untuk alat yang mendukung pratinjau langsung).
4. Klik tombol proses, lalu unduh hasil pada tampilan selesai. Anda dapat memilih **Ubah Pengaturan** untuk memproses ulang file yang sama atau **Proses File Lain** untuk memulai ulang.
5. Gunakan ikon bulan/matahari di kanan atas navbar untuk mengganti Mode Terang dan Mode Gelap.

## Struktur Folder

```text
folioz/
├── main.py                      # Server FastAPI, seluruh endpoint API, dan mount static/
├── requirements.txt             # Daftar dependensi Python backend
├── start.bat                    # Launcher 1-klik Windows (Command Prompt)
├── start.ps1                    # Launcher PowerShell dengan opsi -Port dan -NoBrowser
├── bin/
│   └── realesrgan/              # Binary portable realesrgan-ncnn-vulkan + models/ (opsional, diabaikan Git)
├── services/
│   ├── worker_runner.py         # Runner subprocess singkat untuk isolasi RAM pada tugas PDF berat
│   ├── temp_files.py            # Validasi upload, folder kerja sementara, dan auto-cleanup tmp/
│   ├── pdf_compress.py          # Kompresi PDF (Ghostscript opsional + fallback PyMuPDF/pikepdf)
│   ├── pdf_security.py          # Enkripsi dan dekripsi kata sandi PDF (AES-256 via pikepdf)
│   ├── pdf_compare.py           # Perbandingan teks PDF per baris
│   ├── pdf_convert.py           # Konversi PDF ke Markdown, Word, Excel, dan ekstrak gambar
│   └── image_tools.py           # Kompres, resize, konversi gambar (Pillow), dan wrapper Image HD
├── static/
│   ├── index.html               # Shell antarmuka, navbar, footer, dan pemuatan aset lokal
│   ├── styles.css               # Token tema terang/gelap dan gaya komponen
│   ├── app.js                   # Router, registry 24 alat, pengelola tema, dan utilitas bersama
│   ├── tools/                   # 13 modul JS untuk seluruh 24 alat
│   └── vendor/                  # Aset offline (Tailwind, Lucide, pdf-lib, pdf.js, JSZip, dan font .woff2)
└── tmp/                         # Folder sementara proses backend (dibersihkan otomatis, diabaikan Git)
```

## Informasi Teknis

### Penggunaan RAM Backend

Backend memakai **lazy import** pada seluruh library berat dan menjalankan tugas PDF berat (`Compress PDF`, `Compare PDF`, `PDF to Markdown`, `PDF to Word`, `PDF to Excel`, dan `Extract Images`) melalui subprocess singkat di `services/worker_runner.py`. Saat proses anak selesai, memori langsung dikembalikan ke sistem operasi.

Hasil pengukuran RSS proses server utama (`FastAPI + Uvicorn --workers 1`, diukur pada Windows 64-bit):

| Kondisi Server                                                 | Pemakaian RAM (RSS) |
| -------------------------------------------------------------- | ------------------- |
| Idle setelah startup (`FastAPI + Uvicorn`)                     | 48,0 MB             |
| Setelah memuat `/` dan `/api/health`                           | 49,4 MB             |
| Setelah 5 tugas PDF berat (Compress, MD, Word, Excel, Compare) | 49,7 MB             |
| Setelah `Protect PDF` (`pikepdf` dimuat secara lazy)           | 55,4 MB             |

### Daftar Endpoint API

| Method | Endpoint                          | Fungsi                                                          |
| ------ | --------------------------------- | --------------------------------------------------------------- |
| `GET`  | `/api/health`                     | Status server dan ketersediaan binary `realesrgan-ncnn-vulkan`. |
| `POST` | `/api/pdf/compress`               | Kompresi PDF (`less`, `recommended`, `extreme`).                |
| `POST` | `/api/pdf/protect`                | Enkripsi PDF dengan kata sandi AES-256.                         |
| `POST` | `/api/pdf/unlock`                 | Menghapus kata sandi dari PDF.                                  |
| `POST` | `/api/pdf/compare`                | Membandingkan teks dua file PDF.                                |
| `POST` | `/api/convert/pdf-to-md`          | Konversi PDF ke Markdown dan teks polos.                        |
| `POST` | `/api/convert/pdf-to-docx`        | Konversi PDF ke Word (`.docx`).                                 |
| `POST` | `/api/convert/pdf-to-xlsx`        | Ekstraksi tabel/teks PDF ke Excel (`.xlsx`).                    |
| `POST` | `/api/convert/pdf-extract-images` | Ekstraksi gambar tertanam dari PDF ke `.zip`.                   |
| `POST` | `/api/image/process`              | Kompresi, ubah ukuran, dan konversi format gambar.              |
| `POST` | `/api/image/upscale`              | Peningkatan resolusi gambar 2x atau 4x (Image HD).              |

### Keamanan & Pembersihan File Sementara

- Server secara default hanya mendengarkan alamat loopback `127.0.0.1` sehingga tidak terbuka ke jaringan lokal lain.
- Setiap request backend memakai direktori kerja terpisah di dalam `tmp/` yang otomatis dihapus lewat `BackgroundTasks` segera setelah respons selesai dikirim, serta dibersihkan ulang saat server mulai dan berhenti.

## Binary Eksternal Opsional

Seluruh 23 alat inti berjalan langsung hanya dengan `requirements.txt`. Dua binary berikut bersifat opsional:

1. **Real-ESRGAN NCNN Vulkan (untuk `Image HD`):**
   - Unduh paket portable `realesrgan-ncnn-vulkan` dari rilis resmi GitHub.
   - Letakkan `realesrgan-ncnn-vulkan.exe` (atau `realesrgan-ncnn-vulkan` di Linux/macOS) beserta folder `models/` di dalam `bin/realesrgan/`.
   - Jika belum dipasang, alat `Image HD` akan menampilkan petunjuk pemasangan tanpa mengganggu alat lainnya.

2. **Ghostscript (opsional untuk `Compress PDF`):**
   - Jika `gswin64c`, `gswin32c`, atau `gs` tersedia di `PATH`, `Compress PDF` otomatis memakainya.
   - Jika tidak terpasang, sistem otomatis menggunakan fallback internal (`PyMuPDF + pikepdf`).
