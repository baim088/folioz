import gc
from pathlib import Path


def protect_pdf(input_path: Path, output_path: Path, password: str) -> None:
    if not password:
        raise ValueError("Kata sandi tidak boleh kosong.")

    import pikepdf

    try:
        with pikepdf.open(input_path) as pdf:
            encryption = pikepdf.Encryption(owner=password, user=password, R=6)
            pdf.save(output_path, encryption=encryption)
    except pikepdf.PasswordError as exc:
        raise ValueError("File PDF ini sudah terkunci. Buka kuncinya terlebih dahulu lewat Unlock PDF.") from exc
    except pikepdf.PdfError as exc:
        raise ValueError("File PDF tidak dapat diproses atau rusak.") from exc
    finally:
        gc.collect()


def unlock_pdf(input_path: Path, output_path: Path, password: str) -> bool:
    import pikepdf

    try:
        with pikepdf.open(input_path, password=password) as pdf:
            was_encrypted = bool(pdf.is_encrypted)
            pdf.save(output_path)
            return was_encrypted
    except pikepdf.PasswordError as exc:
        raise ValueError("Kata sandi salah. Periksa kembali lalu coba lagi.") from exc
    except pikepdf.PdfError as exc:
        raise ValueError("File PDF tidak dapat dibuka atau rusak.") from exc
    finally:
        gc.collect()
