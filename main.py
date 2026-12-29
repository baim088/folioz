from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from services.temp_files import cleanup_all_tmp, ensure_tmp_dir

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


@app.get("/", include_in_schema=False)
async def serve_dashboard() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    # Bind to loopback only so the local toolbox is not exposed on the LAN by default.
    uvicorn.run("main:app", host="127.0.0.1", port=8000, workers=1)
