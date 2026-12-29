from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
TMP_DIR = BASE_DIR / "tmp"

STATIC_DIR.mkdir(parents=True, exist_ok=True)
TMP_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Folioz", version="0.1.0")


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "folioz"}


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    # Bind to loopback only so the local toolbox is not exposed on the LAN by default.
    uvicorn.run("main:app", host="127.0.0.1", port=8000, workers=1)
