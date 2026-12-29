import os
from pathlib import Path
import shutil
import tempfile
import uuid

BASE_DIR = Path(__file__).resolve().parent.parent
TMP_DIR = BASE_DIR / "tmp"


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
