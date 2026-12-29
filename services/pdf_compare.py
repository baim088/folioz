import difflib
from pathlib import Path

import pymupdf

MAX_DIFF_ITEMS = 2500


def _extract_lines(pdf_path: Path) -> tuple[list[str], int]:
    try:
        doc = pymupdf.open(pdf_path)
    except Exception as exc:
        raise ValueError(f"Dokumen {pdf_path.name} tidak dapat dibuka atau rusak.") from exc

    try:
        if doc.needs_pass:
            raise ValueError("Salah satu file PDF terkunci kata sandi. Buka proteksinya terlebih dahulu lewat Unlock PDF.")
        lines: list[str] = []
        page_count = len(doc)
        for page in doc:
            text = page.get_text("text") or ""
            for raw_line in text.splitlines():
                stripped = raw_line.rstrip()
                if stripped:
                    lines.append(stripped)
        return lines, page_count
    finally:
        doc.close()


def compare_pdfs(path_a: Path, path_b: Path, name_a: str, name_b: str) -> dict:
    lines_a, pages_a = _extract_lines(path_a)
    lines_b, pages_b = _extract_lines(path_b)

    matcher = difflib.SequenceMatcher(None, lines_a, lines_b)
    diff_items: list[dict[str, str]] = []
    added = 0
    removed = 0
    unchanged = 0
    truncated = False

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            unchanged += i2 - i1
            for line in lines_a[i1:i2]:
                if len(diff_items) < MAX_DIFF_ITEMS:
                    diff_items.append({"type": "equal", "text": line})
                else:
                    truncated = True
        elif tag == "delete":
            removed += i2 - i1
            for line in lines_a[i1:i2]:
                if len(diff_items) < MAX_DIFF_ITEMS:
                    diff_items.append({"type": "delete", "text": line})
                else:
                    truncated = True
        elif tag == "insert":
            added += j2 - j1
            for line in lines_b[j1:j2]:
                if len(diff_items) < MAX_DIFF_ITEMS:
                    diff_items.append({"type": "insert", "text": line})
                else:
                    truncated = True
        elif tag == "replace":
            removed += i2 - i1
            added += j2 - j1
            for line in lines_a[i1:i2]:
                if len(diff_items) < MAX_DIFF_ITEMS:
                    diff_items.append({"type": "delete", "text": line})
                else:
                    truncated = True
            for line in lines_b[j1:j2]:
                if len(diff_items) < MAX_DIFF_ITEMS:
                    diff_items.append({"type": "insert", "text": line})
                else:
                    truncated = True

    return {
        "file_a": {"name": name_a, "pages": pages_a, "lines": len(lines_a)},
        "file_b": {"name": name_b, "pages": pages_b, "lines": len(lines_b)},
        "summary": {
            "identical": added == 0 and removed == 0,
            "added": added,
            "removed": removed,
            "unchanged": unchanged,
            "truncated": truncated,
        },
        "diff": diff_items,
    }
