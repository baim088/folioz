param(
  [string]$PythonVersion = "3.13.3",
  [switch]$WithoutImageHD,
  [switch]$SkipZip
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $RootDir "dist"
$CacheDir = Join-Path $DistDir ".cache"
$StageDir = Join-Path $DistDir "Folioz-Portable"
$AppDir = Join-Path $StageDir "app"
$PythonDir = Join-Path $AppDir "python"
$ZipOut = Join-Path $DistDir "Folioz-Portable.zip"

$EmbedZipName = "python-$PythonVersion-embed-amd64.zip"
$EmbedZipPath = Join-Path $CacheDir $EmbedZipName
$EmbedUrl = "https://www.python.org/ftp/python/$PythonVersion/$EmbedZipName"
$GetPipPath = Join-Path $CacheDir "get-pip.py"
$GetPipUrl = "https://bootstrap.pypa.io/get-pip.py"

New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null

if (-not (Test-Path $EmbedZipPath)) {
  Write-Host "[Folioz] Mengunduh Python Embeddable $PythonVersion..."
  Invoke-WebRequest -Uri $EmbedUrl -OutFile $EmbedZipPath
}

if (-not (Test-Path $GetPipPath)) {
  Write-Host "[Folioz] Mengunduh get-pip.py..."
  Invoke-WebRequest -Uri $GetPipUrl -OutFile $GetPipPath
}

if (Test-Path $StageDir) {
  Write-Host "[Folioz] Membersihkan folder staging lama..."
  Remove-Item -Path $StageDir -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $PythonDir | Out-Null

Write-Host "[Folioz] Mengekstrak Python Embeddable ke app/python/..."
Expand-Archive -Path $EmbedZipPath -DestinationPath $PythonDir -Force

# Enable site-packages and add app/ (parent dir) to sys.path inside ._pth
$PthFile = Get-ChildItem -Path $PythonDir -Filter "python*._pth" | Select-Object -First 1
if (-not $PthFile) {
  throw "File python*._pth tidak ditemukan di $PythonDir"
}

$pthLines = Get-Content -Path $PthFile.FullName | ForEach-Object {
  if ($_ -match "^#\s*import site") { "import site" } else { $_ }
}
if ($pthLines -notcontains "..") {
  $pthLines = @("..") + $pthLines
}
Set-Content -Path $PthFile.FullName -Value $pthLines -Encoding ASCII

$PortablePython = Join-Path $PythonDir "python.exe"

Write-Host "[Folioz] Memasang pip di Python portable..."
& $PortablePython $GetPipPath --no-warn-script-location --quiet
if ($LASTEXITCODE -ne 0) { throw "Gagal memasang pip di Python portable." }

Write-Host "[Folioz] Memasang dependensi dari requirements.txt (ini mungkin butuh 1-3 menit)..."
& $PortablePython -m pip install --no-cache-dir --no-warn-script-location -r (Join-Path $RootDir "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "Gagal memasang requirements.txt ke Python portable." }

Write-Host "[Folioz] Menyalin file aplikasi Folioz..."
Copy-Item -Path (Join-Path $RootDir "main.py") -Destination $AppDir
Copy-Item -Path (Join-Path $RootDir "launcher_tray.py") -Destination $AppDir

$ServicesDst = Join-Path $AppDir "services"
New-Item -ItemType Directory -Force -Path $ServicesDst | Out-Null
Get-ChildItem -Path (Join-Path $RootDir "services") -File | Where-Object { $_.Extension -eq ".py" -or $_.Name -eq ".gitkeep" } | Copy-Item -Destination $ServicesDst

Copy-Item -Path (Join-Path $RootDir "static") -Destination (Join-Path $AppDir "static") -Recurse

$TmpDst = Join-Path $AppDir "tmp"
New-Item -ItemType Directory -Force -Path $TmpDst | Out-Null
New-Item -ItemType File -Force -Path (Join-Path $TmpDst ".gitkeep") | Out-Null

$RealEsrganSrc = Join-Path $RootDir "bin\realesrgan"
$RealEsrganExe = Join-Path $RealEsrganSrc "realesrgan-ncnn-vulkan.exe"
if (-not $WithoutImageHD -and (Test-Path $RealEsrganExe)) {
  Write-Host "[Folioz] Menyertakan binary Image HD (bin/realesrgan/)..."
  $BinDst = Join-Path $AppDir "bin\realesrgan"
  New-Item -ItemType Directory -Force -Path $BinDst | Out-Null
  Copy-Item -Path (Join-Path $RealEsrganSrc "*") -Destination $BinDst -Recurse
} else {
  Write-Host "[Folioz] Melewati bin/realesrgan/ (Image HD opsional)."
}

# Remove __pycache__ folders to keep portable bundle smaller
Get-ChildItem -Path $AppDir -Directory -Recurse -Filter "__pycache__" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue

# Create non-IT user entry point (zero black CMD window)
$VbsContent = @'
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
appDir = fso.BuildPath(baseDir, "app")
pythonw = fso.BuildPath(appDir, "python\pythonw.exe")
launcher = fso.BuildPath(appDir, "launcher_tray.py")
shell.CurrentDirectory = appDir
shell.Run """" & pythonw & """ """ & launcher & """", 0, False
'@
Set-Content -Path (Join-Path $StageDir "Buka Folioz.vbs") -Value $VbsContent -Encoding ASCII

$GuideContent = @'
Folioz - Alat PDF dan Gambar Offline

Cara Pakai:
1. Klik ganda file "Buka Folioz.vbs".
2. Tunggu 1-2 detik, browser akan terbuka otomatis ke halaman Folioz.
3. Tidak perlu koneksi internet dan tidak perlu install Python.

Cara Menutup Folioz:
- Klik kanan ikon "F" biru (Folioz) di pojok kanan bawah layar (dekat jam Windows),
  lalu pilih "Keluar".
- Jika tab browser tidak sengaja tertutup, klik ikon "F" tersebut untuk membukanya lagi.

Catatan:
- Jangan hapus atau pindahkan folder "app" karena berisi seluruh program Folioz.
'@
Set-Content -Path (Join-Path $StageDir "Cara Pakai.txt") -Value $GuideContent -Encoding UTF8

$FolderBytes = (Get-ChildItem -Path $StageDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
$FolderMB = [math]::Round($FolderBytes / 1MB, 1)
Write-Host "[Folioz] Folder portable siap: $StageDir ($FolderMB MB)"

if (-not $SkipZip) {
  if (Test-Path $ZipOut) { Remove-Item -Path $ZipOut -Force }
  Write-Host "[Folioz] Membuat arsip ZIP: $ZipOut ..."
  Compress-Archive -Path $StageDir -DestinationPath $ZipOut -CompressionLevel Optimal -Force
  $ZipMB = [math]::Round((Get-Item $ZipOut).Length / 1MB, 1)
  Write-Host "[Folioz] Selesai! Paket siap dibagikan: $ZipOut ($ZipMB MB)"
}
