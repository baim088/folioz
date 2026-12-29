from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from services.pdf_compress import compress_pdf
from services.pdf_security import protect_pdf, unlock_pdf
from services.temp_files import cleanup_all_tmp, cleanup_paths, create_job_dir, ensure_tmp_dir, save_upload_pdf

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

STATIC_DIR.mkdir(parents=True, exist_ok=True)
ensure_tmp_dir()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    cleanup_all_tmp()
    yield
    cleanup_all_tmp()


app = FastAPI(title="Folioz", version="1.0.0", lifespan=lifespan)


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "folioz", "version": "1.0.0"}


@app.post("/api/pdf/compress")
async def api_compress_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    level: str = Form("recommended"),
) -> FileResponse:
    job_dir = create_job_dir("compress_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}-compressed.pdf"
        stats = compress_pdf(input_path, output_path, level=level)
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal mengompres file PDF.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/pdf",
        filename=f"{stem}-compressed.pdf",
        headers={
            "X-Original-Size": str(stats["original_size"]),
            "X-Compressed-Size": str(stats["compressed_size"]),
            "X-Compression-Engine": str(stats["engine"]),
        },
    )


@app.post("/api/pdf/protect")
async def api_protect_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(...),
) -> FileResponse:
    job_dir = create_job_dir("protect_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}-protected.pdf"
        protect_pdf(input_path, output_path, password=password)
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal mengunci dokumen PDF.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/pdf",
        filename=f"{stem}-protected.pdf",
    )


@app.post("/api/pdf/unlock")
async def api_unlock_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(""),
) -> FileResponse:
    job_dir = create_job_dir("unlock_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}-unlocked.pdf"
        was_encrypted = unlock_pdf(input_path, output_path, password=password)
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal membuka proteksi PDF.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/pdf",
        filename=f"{stem}-unlocked.pdf",
        headers={"X-Was-Encrypted": "true" if was_encrypted else "false"},
    )


@app.get("/", include_in_schema=False)
async def serve_dashboard() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    # Bind to loopback only so the local toolbox is not exposed on the LAN by default.
    uvicorn.run("main:app", host="127.0.0.1", port=8000, workers=1)
