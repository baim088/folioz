import io
from pathlib import Path
import shutil
import subprocess

GS_PRESETS = {
    "extreme": "/screen",
    "recommended": "/ebook",
    "less": "/printer",
}

FALLBACK_IMAGE_PROFILES = {
    "extreme": {"max_dim": 1000, "quality": 45},
    "recommended": {"max_dim": 1500, "quality": 68},
    "less": None,
}


def find_ghostscript() -> str | None:
    for binary in ("gswin64c", "gswin32c", "gs"):
        found = shutil.which(binary)
        if found:
            return found
    return None


def _compress_with_ghostscript(gs_bin: str, input_path: Path, output_path: Path, level: str) -> bool:
    preset = GS_PRESETS[level]
    cmd = [
        gs_bin,
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.4",
        f"-dPDFSETTINGS={preset}",
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        "-dDetectDuplicateImages=true",
        "-dCompressFonts=true",
        f"-sOutputFile={output_path}",
        str(input_path),
    ]
    result = subprocess.run(
        cmd,
        shell=False,
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    return result.returncode == 0 and output_path.exists() and output_path.stat().st_size > 0


def _recompress_embedded_images(input_path: Path, temp_path: Path, max_dim: int, quality: int) -> Path:
    from PIL import Image
    import pymupdf

    doc = pymupdf.open(input_path)
    seen_xrefs: set[int] = set()
    try:
        for page in doc:
            for img_info in page.get_images(full=True):
                xref = img_info[0]
                if xref in seen_xrefs:
                    continue
                seen_xrefs.add(xref)
                try:
                    extracted = doc.extract_image(xref)
                    raw = extracted.get("image")
                    if not raw or len(raw) < 16 * 1024:
                        continue

                    with Image.open(io.BytesIO(raw)) as pil_img:
                        # Skip images with transparency so alpha channels stay intact.
                        if pil_img.mode in ("RGBA", "LA") or "transparency" in pil_img.info:
                            continue
                        rgb = pil_img.convert("RGB")
                        if max(rgb.width, rgb.height) > max_dim:
                            rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

                        buf = io.BytesIO()
                        rgb.save(buf, format="JPEG", quality=quality, optimize=True)
                        new_bytes = buf.getvalue()

                        if len(new_bytes) < len(raw):
                            page.replace_image(xref, stream=new_bytes)
                except Exception:
                    continue

        doc.save(temp_path, garbage=4, deflate=True, clean=True)
    finally:
        doc.close()
    return temp_path


def _optimize_with_pikepdf(source_path: Path, output_path: Path) -> None:
    import pikepdf

    try:
        with pikepdf.open(source_path) as pdf:
            pdf.remove_unreferenced_resources()
            pdf.save(
                output_path,
                compress_streams=True,
                recompress_flate=True,
                object_stream_mode=pikepdf.ObjectStreamMode.generate,
            )
    except pikepdf.PasswordError as exc:
        raise ValueError("File PDF terkunci kata sandi. Buka kuncinya terlebih dahulu lewat Unlock PDF.") from exc


def compress_pdf(input_path: Path, output_path: Path, level: str = "recommended") -> dict[str, int | str]:
    if level not in GS_PRESETS:
        raise ValueError("Pilihan tingkat kompresi tidak valid.")

    original_size = input_path.stat().st_size
    engine_used = "pikepdf"

    gs_bin = find_ghostscript()
    if gs_bin and _compress_with_ghostscript(gs_bin, input_path, output_path, level):
        engine_used = "ghostscript"
    else:
        source_for_pike = input_path
        profile = FALLBACK_IMAGE_PROFILES[level]
        if profile is not None:
            inter_path = input_path.parent / "recompressed.pdf"
            try:
                source_for_pike = _recompress_embedded_images(
                    input_path, inter_path, profile["max_dim"], profile["quality"]
                )
                engine_used = "pymupdf+pikepdf"
            except Exception:
                source_for_pike = input_path
        _optimize_with_pikepdf(source_for_pike, output_path)

    compressed_size = output_path.stat().st_size

    # Keep the original bytes when an already-optimized PDF cannot shrink further.
    if compressed_size >= original_size:
        shutil.copy2(input_path, output_path)
        compressed_size = original_size

    return {
        "original_size": original_size,
        "compressed_size": compressed_size,
        "engine": engine_used,
    }
