from pathlib import Path

import pikepdf


def protect_pdf(input_path: Path, output_path: Path, password: str) -> None:
    if not password:
        raise ValueError("Kata sandi tidak boleh kosong.")

    try:
        with pikepdf.open(input_path) as pdf:
            encryption = pikepdf.Encryption(owner=password, user=password, R=6)
            pdf.save(output_path, encryption=encryption)
    except pikepdf.PasswordError as exc:
        raise ValueError("PDF ini sudah terkunci kata sandi. Gunakan Unlock PDF terlebih dahulu.") from exc
    except pikepdf.PdfError as exc:
        raise ValueError("Dokumen PDF tidak dapat diproses atau rusak.") from exc


def unlock_pdf(input_path: Path, output_path: Path, password: str) -> bool:
    try:
        with pikepdf.open(input_path, password=password) as pdf:
            was_encrypted = bool(pdf.is_encrypted)
            pdf.save(output_path)
            return was_encrypted
    except pikepdf.PasswordError as exc:
        raise ValueError("Kata sandi salah. Periksa kembali kata sandi dokumen PDF ini.") from exc
    except pikepdf.PdfError as exc:
        raise ValueError("Dokumen PDF tidak dapat dibuka atau rusak.") from exc
