from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from services.image_tools import find_realesrgan
from services.temp_files import (
    cleanup_all_tmp,
    cleanup_paths,
    create_job_dir,
    ensure_tmp_dir,
    save_upload_image,
    save_upload_pdf,
)
from services.worker_runner import run_in_worker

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
async def health_check() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "service": "folioz",
        "version": "1.0.0",
        "realesrgan_available": find_realesrgan() is not None,
    }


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
        stats = run_in_worker(
            "compress_pdf",
            {"input_path": str(input_path), "output_path": str(output_path), "level": level},
            job_dir,
        )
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
        from services.pdf_security import protect_pdf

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
        from services.pdf_security import unlock_pdf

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


@app.post("/api/pdf/compare")
async def api_compare_pdf(
    file_a: UploadFile = File(...),
    file_b: UploadFile = File(...),
) -> dict:
    job_dir = create_job_dir("compare_")
    try:
        path_a, _, _ = await save_upload_pdf(file_a, job_dir, target_name="a.pdf")
        path_b, _, _ = await save_upload_pdf(file_b, job_dir, target_name="b.pdf")
        return run_in_worker(
            "compare_pdfs",
            {
                "path_a": str(path_a),
                "path_b": str(path_b),
                "name_a": file_a.filename or "dokumen-a.pdf",
                "name_b": file_b.filename or "dokumen-b.pdf",
            },
            job_dir,
        )
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Gagal membandingkan kedua dokumen PDF.") from exc
    finally:
        cleanup_paths(job_dir)


@app.post("/api/convert/pdf-to-md")
async def api_pdf_to_md(file: UploadFile = File(...)) -> dict:
    job_dir = create_job_dir("pdf2md_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        result = run_in_worker("pdf_to_markdown", {"input_path": str(input_path)}, job_dir)
        return {**result, "stem": stem}
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Gagal mengonversi PDF ke Markdown.") from exc
    finally:
        cleanup_paths(job_dir)


@app.post("/api/convert/pdf-to-docx")
async def api_pdf_to_docx(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
) -> FileResponse:
    job_dir = create_job_dir("pdf2docx_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}.docx"
        pages = run_in_worker(
            "pdf_to_docx",
            {"input_path": str(input_path), "output_path": str(output_path)},
            job_dir,
        )
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal mengonversi PDF ke Word.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=f"{stem}.docx",
        headers={"X-Page-Count": str(pages)},
    )


@app.post("/api/convert/pdf-to-xlsx")
async def api_pdf_to_xlsx(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
) -> FileResponse:
    job_dir = create_job_dir("pdf2xlsx_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}.xlsx"
        stats = run_in_worker(
            "pdf_to_xlsx",
            {"input_path": str(input_path), "output_path": str(output_path)},
            job_dir,
        )
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal mengonversi PDF ke Excel.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"{stem}.xlsx",
        headers={
            "X-Page-Count": str(stats["pages"]),
            "X-Tables-Found": str(stats["tables_found"]),
        },
    )


@app.post("/api/convert/pdf-extract-images")
async def api_pdf_extract_images(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
) -> FileResponse:
    job_dir = create_job_dir("extractimg_")
    try:
        input_path, stem, _ = await save_upload_pdf(file, job_dir)
        output_path = job_dir / f"{stem}-images.zip"
        stats = run_in_worker(
            "extract_images_from_pdf",
            {"input_path": str(input_path), "output_zip_path": str(output_path)},
            job_dir,
        )
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal mengekstrak gambar dari PDF.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="application/zip",
        filename=f"{stem}-images.zip",
        headers={
            "X-Page-Count": str(stats["pages"]),
            "X-Image-Count": str(stats["image_count"]),
        },
    )


@app.post("/api/image/process")
async def api_process_image(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    width: int | None = Form(None),
    height: int | None = Form(None),
    quality: int = Form(85),
    format: str = Form("webp"),
    keep_aspect: bool = Form(True),
) -> FileResponse:
    job_dir = create_job_dir("imgproc_")
    try:
        from services.image_tools import process_image

        input_path, stem, _ = await save_upload_image(file, job_dir)
        stats = process_image(
            input_path,
            job_dir,
            stem=stem,
            width=width,
            height=height,
            quality=quality,
            fmt=format,
            keep_aspect=keep_aspect,
        )
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal memproses gambar.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        stats["output_path"],
        media_type=stats["mime"],
        filename=stats["filename"],
        headers={
            "X-Original-Size": str(stats["original_size"]),
            "X-Output-Size": str(stats["output_size"]),
            "X-Output-Width": str(stats["width"]),
            "X-Output-Height": str(stats["height"]),
        },
    )


@app.post("/api/image/upscale")
async def api_upscale_image(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    scale: int = Form(2),
    model: str = Form("default"),
) -> FileResponse:
    job_dir = create_job_dir("upscale_")
    try:
        from services.image_tools import upscale_image

        input_path, stem, _ = await save_upload_image(file, job_dir)
        output_path = job_dir / f"{stem}-{scale}x-hd.png"
        stats = upscale_image(input_path, output_path, scale=scale, model=model)
    except HTTPException:
        cleanup_paths(job_dir)
        raise
    except ValueError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        cleanup_paths(job_dir)
        raise HTTPException(status_code=500, detail="Gagal meningkatkan resolusi gambar.") from exc

    background_tasks.add_task(cleanup_paths, job_dir)
    return FileResponse(
        output_path,
        media_type="image/png",
        filename=f"{stem}-{scale}x-hd.png",
        headers={
            "X-Original-Size": str(stats["original_size"]),
            "X-Output-Size": str(stats["output_size"]),
            "X-Output-Width": str(stats["width"]),
            "X-Output-Height": str(stats["height"]),
        },
    )


@app.get("/", include_in_schema=False)
async def serve_dashboard() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    # Bind to loopback only so the local toolbox is not exposed on the LAN by default.
    uvicorn.run("main:app", host="127.0.0.1", port=8000, workers=1)
