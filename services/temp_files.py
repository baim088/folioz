import os
from pathlib import Path
import re
import shutil
import tempfile
import uuid

from fastapi import HTTPException, UploadFile

BASE_DIR = Path(__file__).resolve().parent.parent
TMP_DIR = BASE_DIR / "tmp"
CHUNK_SIZE = 1024 * 1024


def ensure_tmp_dir() -> Path:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    return TMP_DIR


def create_job_dir(prefix: str = "job_") -> Path:
    ensure_tmp_dir()
    job_dir = TMP_DIR / f"{prefix}{uuid.uuid4().hex}"
    job_dir.mkdir(parents=True, exist_ok=True)
    return job_dir


def create_temp_file(suffix: str = "", prefix: str = "folioz_") -> Path:
    ensure_tmp_dir()
    fd, raw_path = tempfile.mkstemp(prefix=prefix, suffix=suffix, dir=TMP_DIR)
    os.close(fd)
    return Path(raw_path)


def sanitize_stem(filename: str | None, fallback: str = "dokumen") -> str:
    raw = Path(filename or "").stem
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", raw).strip("-.")
    return cleaned[:100] or fallback


async def save_upload_pdf(upload: UploadFile, job_dir: Path, target_name: str = "input.pdf") -> tuple[Path, str, int]:
    """Validate and stream an uploaded PDF into an isolated job directory inside tmp/."""
    filename = upload.filename or ""
    content_type = (upload.content_type or "").lower()
    if not filename.lower().endswith(".pdf") and content_type not in {"application/pdf", "application/x-pdf"}:
        raise HTTPException(status_code=400, detail="Format file tidak didukung. Pilih file PDF (.pdf).")

    dest = job_dir / target_name
    total_bytes = 0
    header = b""

    with dest.open("wb") as out:
        while True:
            chunk = await upload.read(CHUNK_SIZE)
            if not chunk:
                break
            if not header:
                header = chunk[:8]
            total_bytes += len(chunk)
            out.write(chunk)

    await upload.close()

    if total_bytes == 0:
        raise HTTPException(status_code=400, detail="File PDF kosong tidak dapat diproses.")

    if not header.lstrip().startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File bukan dokumen PDF yang valid.")

    return dest, sanitize_stem(filename), total_bytes


ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}


async def save_upload_image(upload: UploadFile, job_dir: Path, target_name: str = "input") -> tuple[Path, str, int]:
    """Validate and stream an uploaded image into an isolated job directory inside tmp/."""
    filename = upload.filename or ""
    ext = Path(filename).suffix.lower()
    content_type = (upload.content_type or "").lower()

    if ext not in ALLOWED_IMAGE_EXTS and not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Format file tidak didukung. Pilih gambar JPG, PNG, atau WebP.")

    safe_ext = ext if ext in ALLOWED_IMAGE_EXTS else ".png"
    dest = job_dir / f"{target_name}{safe_ext}"
    total_bytes = 0

    with dest.open("wb") as out:
        while True:
            chunk = await upload.read(CHUNK_SIZE)
            if not chunk:
                break
            total_bytes += len(chunk)
            out.write(chunk)

    await upload.close()

    if total_bytes == 0:
        raise HTTPException(status_code=400, detail="File gambar kosong tidak dapat diproses.")

    return dest, sanitize_stem(filename, "gambar"), total_bytes


def cleanup_paths(*paths: Path | str) -> None:
    """Remove temporary files or directories safely for FastAPI BackgroundTasks."""
    resolved_tmp = ensure_tmp_dir().resolve()
    for item in paths:
        if not item:
            continue
        target = Path(item).resolve()
        # Only allow deletion inside tmp/ so callers cannot delete workspace files.
        if resolved_tmp not in target.parents:
            continue
        if target.is_dir():
            shutil.rmtree(target, ignore_errors=True)
        elif target.exists():
            try:
                target.unlink()
            except OSError:
                pass


def cleanup_all_tmp() -> int:
    """Clear leftover artifacts in tmp/ on startup or shutdown while keeping .gitkeep."""
    ensure_tmp_dir()
    removed = 0
    for entry in TMP_DIR.iterdir():
        if entry.name == ".gitkeep":
            continue
        if entry.is_dir():
            shutil.rmtree(entry, ignore_errors=True)
            removed += 1
        else:
            try:
                entry.unlink()
                removed += 1
            except OSError:
                pass
    return removed
