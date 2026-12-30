from pathlib import Path
import zipfile


def _ensure_readable_pdf(input_path: Path) -> int:
    import pymupdf

    try:
        doc = pymupdf.open(input_path)
    except Exception as exc:
        raise ValueError("File PDF tidak dapat dibuka atau rusak.") from exc
    try:
        if doc.needs_pass:
            raise ValueError("File PDF terkunci kata sandi. Buka kuncinya terlebih dahulu lewat Unlock PDF.")
        return len(doc)
    finally:
        doc.close()


def pdf_to_markdown(input_path: Path) -> dict[str, str | int]:
    import pymupdf
    import pymupdf4llm

    page_count = _ensure_readable_pdf(input_path)
    md_text = pymupdf4llm.to_markdown(str(input_path))

    doc = pymupdf.open(input_path)
    try:
        plain_parts = [(page.get_text("text") or "").strip() for page in doc]
    finally:
        doc.close()

    plain_text = "\n\n".join(part for part in plain_parts if part)
    return {
        "pages": page_count,
        "markdown": md_text.strip(),
        "plain_text": plain_text,
    }


def pdf_to_docx(input_path: Path, output_path: Path) -> int:
    from pdf2docx import Converter

    page_count = _ensure_readable_pdf(input_path)
    converter = Converter(str(input_path))
    try:
        converter.convert(str(output_path))
    finally:
        converter.close()

    if not output_path.exists() or output_path.stat().st_size == 0:
        raise ValueError("Gagal menghasilkan file Word dari dokumen PDF ini.")
    return page_count


def pdf_to_xlsx(input_path: Path, output_path: Path) -> dict[str, int]:
    from openpyxl import Workbook
    import pdfplumber

    page_count = _ensure_readable_pdf(input_path)
    wb = Workbook()
    default_sheet = wb.active
    tables_found = 0

    with pdfplumber.open(str(input_path)) as pdf:
        for page_idx, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables() or []
            for table_idx, table in enumerate(tables, start=1):
                cleaned_rows = [
                    ["" if cell is None else str(cell).strip() for cell in row]
                    for row in table
                    if row and any(cell is not None and str(cell).strip() for cell in row)
                ]
                if not cleaned_rows:
                    continue

                tables_found += 1
                title = f"Hal {page_idx}" if len(tables) == 1 else f"Hal {page_idx}_{table_idx}"
                ws = default_sheet if tables_found == 1 else wb.create_sheet(title=title[:31])
                if tables_found == 1:
                    ws.title = title[:31]

                for row in cleaned_rows:
                    ws.append(row)

        # Fallback to plain text lines per sheet when no bordered tables are detected.
        if tables_found == 0:
            default_sheet.title = "Teks PDF"
            for page_idx, page in enumerate(pdf.pages, start=1):
                text = (page.extract_text() or "").strip()
                if not text:
                    continue
                default_sheet.append([f"--- Halaman {page_idx} ---"])
                for line in text.splitlines():
                    stripped = line.strip()
                    if stripped:
                        default_sheet.append([stripped])

    wb.save(str(output_path))
    return {"pages": page_count, "tables_found": tables_found}


def extract_images_from_pdf(input_path: Path, output_zip_path: Path) -> dict[str, int]:
    import pymupdf

    page_count = _ensure_readable_pdf(input_path)
    doc = pymupdf.open(input_path)
    seen_xrefs: set[int] = set()
    extracted_count = 0

    try:
        with zipfile.ZipFile(output_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for page_idx, page in enumerate(doc, start=1):
                img_idx = 0
                for img_info in page.get_images(full=True):
                    xref = img_info[0]
                    if xref in seen_xrefs:
                        continue
                    seen_xrefs.add(xref)
                    try:
                        data = doc.extract_image(xref)
                        raw = data.get("image")
                        ext = data.get("ext", "png")
                        if not raw:
                            continue
                        img_idx += 1
                        extracted_count += 1
                        zf.writestr(f"page_{page_idx:03d}_img_{img_idx:02d}.{ext}", raw)
                    except Exception:
                        continue
    finally:
        doc.close()

    if extracted_count == 0:
        if output_zip_path.exists():
            output_zip_path.unlink(missing_ok=True)
        raise ValueError("Tidak ada gambar yang ditemukan di dalam file PDF ini.")

    return {"pages": page_count, "image_count": extracted_count}
