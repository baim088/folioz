from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
_CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def _worker_python() -> str:
    exe = Path(sys.executable)
    if exe.name.lower() == "pythonw.exe":
        sibling = exe.with_name("python.exe")
        if sibling.is_file():
            return str(sibling)
    return str(exe)


def _dispatch(task: str, args: dict[str, Any]) -> Any:
    if task == "compress_pdf":
        from services.pdf_compress import compress_pdf

        return compress_pdf(Path(args["input_path"]), Path(args["output_path"]), level=args["level"])
    if task == "compare_pdfs":
        from services.pdf_compare import compare_pdfs

        return compare_pdfs(Path(args["path_a"]), Path(args["path_b"]), args["name_a"], args["name_b"])
    if task == "pdf_to_markdown":
        from services.pdf_convert import pdf_to_markdown

        return pdf_to_markdown(Path(args["input_path"]))
    if task == "pdf_to_docx":
        from services.pdf_convert import pdf_to_docx

        return pdf_to_docx(Path(args["input_path"]), Path(args["output_path"]))
    if task == "pdf_to_xlsx":
        from services.pdf_convert import pdf_to_xlsx

        return pdf_to_xlsx(Path(args["input_path"]), Path(args["output_path"]))
    if task == "extract_images_from_pdf":
        from services.pdf_convert import extract_images_from_pdf

        return extract_images_from_pdf(Path(args["input_path"]), Path(args["output_zip_path"]))
    raise ValueError(f"Tugas worker tidak dikenal: {task}")


def run_in_worker(task: str, args: dict[str, Any], work_dir: Path, timeout: int = 240) -> Any:
    """Run a memory-heavy PDF task in a short-lived subprocess so OS memory is reclaimed immediately."""
    result_path = work_dir / ".worker_result.json"
    payload = json.dumps({"task": task, "args": args})

    try:
        proc = subprocess.run(
            [_worker_python(), "-m", "services.worker_runner", str(result_path)],
            input=payload,
            cwd=str(BASE_DIR),
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=timeout,
            check=False,
            creationflags=_CREATE_NO_WINDOW,
        )
    except subprocess.TimeoutExpired as exc:
        result_path.unlink(missing_ok=True)
        raise RuntimeError("Proses melebihi batas waktu.") from exc

    if not result_path.exists():
        hint = (proc.stderr or proc.stdout or "").strip()[:240]
        raise RuntimeError(hint or "Worker berhenti tanpa mengembalikan hasil.")

    try:
        data = json.loads(result_path.read_text(encoding="utf-8"))
    finally:
        result_path.unlink(missing_ok=True)

    if data.get("ok"):
        return data.get("result")

    detail = str(data.get("detail") or "Proses gagal dijalankan.")
    if data.get("error_type") == "value":
        raise ValueError(detail)
    raise RuntimeError(detail)


def _main() -> None:
    result_path = Path(sys.argv[1])
    try:
        req = json.loads(sys.stdin.read())
        res = _dispatch(req["task"], req["args"])
        out = {"ok": True, "result": res}
    except ValueError as exc:
        out = {"ok": False, "error_type": "value", "detail": str(exc)}
    except Exception as exc:
        out = {"ok": False, "error_type": "internal", "detail": str(exc)}

    result_path.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    _main()
