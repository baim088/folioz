import gc
from pathlib import Path
import shutil
import subprocess

BASE_DIR = Path(__file__).resolve().parent.parent
REALESRGAN_DIR = BASE_DIR / "bin" / "realesrgan"

FORMAT_CONFIG = {
    "jpg": {"pil_format": "JPEG", "mime": "image/jpeg", "ext": ".jpg"},
    "jpeg": {"pil_format": "JPEG", "mime": "image/jpeg", "ext": ".jpg"},
    "png": {"pil_format": "PNG", "mime": "image/png", "ext": ".png"},
    "webp": {"pil_format": "WEBP", "mime": "image/webp", "ext": ".webp"},
}

REALESRGAN_MODELS = {
    "default": "realesrgan-x4plus",
    "anime": "realesrgan-x4plus-anime",
}


def find_realesrgan() -> Path | None:
    for candidate in (
        REALESRGAN_DIR / "realesrgan-ncnn-vulkan.exe",
        REALESRGAN_DIR / "realesrgan-ncnn-vulkan",
    ):
        if candidate.is_file():
            return candidate
    found = shutil.which("realesrgan-ncnn-vulkan")
    return Path(found) if found else None


def process_image(
    input_path: Path,
    output_dir: Path,
    stem: str,
    width: int | None = None,
    height: int | None = None,
    quality: int = 85,
    fmt: str = "webp",
    keep_aspect: bool = True,
) -> dict:
    fmt_key = (fmt or "webp").lower().strip()
    if fmt_key not in FORMAT_CONFIG:
        raise ValueError("Format gambar tidak didukung. Pilih JPG, PNG, atau WebP.")

    cfg = FORMAT_CONFIG[fmt_key]
    original_size = input_path.stat().st_size
    safe_quality = max(10, min(100, int(quality)))

    from PIL import Image, ImageOps

    try:
        with Image.open(input_path) as raw_img:
            img = ImageOps.exif_transpose(raw_img)
            orig_w, orig_h = img.size

            target_w = width if width and width > 0 else None
            target_h = height if height and height > 0 else None

            if target_w or target_h:
                if target_w and target_h and not keep_aspect:
                    img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)
                elif target_w and target_h and keep_aspect:
                    img = img.copy()
                    img.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
                elif target_w:
                    calc_h = max(1, round((target_w / orig_w) * orig_h))
                    img = img.resize((target_w, calc_h), Image.Resampling.LANCZOS)
                elif target_h:
                    calc_w = max(1, round((target_h / orig_h) * orig_w))
                    img = img.resize((calc_w, target_h), Image.Resampling.LANCZOS)

            out_w, out_h = img.size
            output_path = output_dir / f"{stem}-processed{cfg['ext']}"

            save_kwargs = {}
            if cfg["pil_format"] == "JPEG":
                if img.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", img.size, (255, 255, 255))
                    rgba = img.convert("RGBA")
                    bg.paste(rgba, mask=rgba.split()[-1])
                    img = bg
                elif img.mode != "RGB":
                    img = img.convert("RGB")
                save_kwargs = {"quality": safe_quality, "optimize": True}
            elif cfg["pil_format"] == "WEBP":
                if img.mode not in ("RGB", "RGBA"):
                    img = img.convert("RGBA" if "transparency" in img.info else "RGB")
                save_kwargs = {"quality": safe_quality, "method": 4}
            else:
                save_kwargs = {"optimize": True}

            img.save(output_path, format=cfg["pil_format"], **save_kwargs)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("File gambar tidak dapat dibuka atau rusak.") from exc
    finally:
        gc.collect()

    return {
        "output_path": output_path,
        "filename": output_path.name,
        "mime": cfg["mime"],
        "original_size": original_size,
        "output_size": output_path.stat().st_size,
        "original_width": orig_w,
        "original_height": orig_h,
        "width": out_w,
        "height": out_h,
    }


def upscale_image(input_path: Path, output_path: Path, scale: int = 2, model: str = "default") -> dict:
    if scale not in (2, 4):
        raise ValueError("Skala upscaling harus 2 atau 4.")

    model_name = REALESRGAN_MODELS.get(model, REALESRGAN_MODELS["default"])
    binary = find_realesrgan()
    if not binary:
        raise RuntimeError(
            "Binary realesrgan-ncnn-vulkan belum terpasang di bin/realesrgan/. "
            "Unduh rilis portable realesrgan-ncnn-vulkan lalu letakkan executable dan folder models/ ke bin/realesrgan/."
        )

    from PIL import Image

    try:
        with Image.open(input_path) as img:
            orig_w, orig_h = img.size
            if max(orig_w, orig_h) > 8192:
                raise ValueError("Ukuran gambar terlalu besar (maksimal 8192 px per sisi).")
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("File gambar tidak dapat dibuka atau rusak.") from exc

    cmd = [
        str(binary),
        "-i",
        str(input_path),
        "-o",
        str(output_path),
        "-s",
        str(scale),
        "-n",
        model_name,
        "-f",
        "png",
    ]
    models_dir = binary.parent / "models"
    if models_dir.is_dir():
        cmd.extend(["-m", str(models_dir)])

    result = subprocess.run(
        cmd,
        shell=False,
        capture_output=True,
        text=True,
        timeout=240,
        check=False,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if result.returncode != 0 or not output_path.exists() or output_path.stat().st_size == 0:
        err_hint = (result.stderr or result.stdout or "").strip()[:240]
        raise RuntimeError(f"Proses Image HD gagal dijalankan. {err_hint}".strip())

    with Image.open(output_path) as out_img:
        out_w, out_h = out_img.size

    gc.collect()
    return {
        "original_size": input_path.stat().st_size,
        "output_size": output_path.stat().st_size,
        "original_width": orig_w,
        "original_height": orig_h,
        "width": out_w,
        "height": out_h,
    }
