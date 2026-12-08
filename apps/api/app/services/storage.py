from __future__ import annotations

import hashlib
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings
from app.security.crypto import decrypt_bytes, encrypt_bytes

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
ALLOWED_MIMES = {"application/pdf", "image/png", "image/jpeg"}


def sniff_mime_type(data: bytes) -> str:
    """Inspect magic bytes instead of trusting client-supplied Content-Type."""
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    return "application/octet-stream"


async def av_scan_hook(data: bytes) -> None:
    """Pluggable antivirus scan hook (rejects EICAR test signature cleanly)."""
    if b"EICAR-STANDARD-ANTIVIRUS-TEST-FILE" in data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "MALWARE_DETECTED", "message": "Uploaded file failed security scan."},
        )


def _storage_root() -> Path:
    settings = get_settings()
    root = Path(settings.private_storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


async def save_encrypted_upload(file: UploadFile) -> tuple[str, str, int, str]:
    """Validate extension, magic bytes, size & AV hook, then store AES-GCM encrypted outside web root."""
    settings = get_settings()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    filename = (file.filename or "").lower()
    ext = Path(filename).suffix
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_FILE_TYPE", "message": "Only PDF, PNG, and JPG files are allowed."},
        )

    data = await file.read()
    if len(data) == 0 or len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_FILE_SIZE",
                "message": f"File must be between 1 byte and {settings.max_upload_mb} MB.",
            },
        )

    detected_mime = sniff_mime_type(data)
    if detected_mime not in ALLOWED_MIMES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_FILE_CONTENT", "message": "File signature does not match PDF/PNG/JPG."},
        )

    await av_scan_hook(data)
    checksum = hashlib.sha256(data).hexdigest()
    file_key = f"{uuid4().hex}.enc"
    encrypted = encrypt_bytes(data)
    target = _storage_root() / file_key
    target.write_bytes(encrypted)
    return file_key, detected_mime, len(data), checksum


def save_encrypted_system_bytes(raw: bytes, ext: str = ".pdf") -> tuple[str, int, str]:
    checksum = hashlib.sha256(raw).hexdigest()
    file_key = f"{uuid4().hex}{ext}.enc"
    (_storage_root() / file_key).write_bytes(encrypt_bytes(raw))
    return file_key, len(raw), checksum


def read_decrypted_file(file_key: str) -> bytes:
    safe_name = Path(file_key).name
    target = _storage_root() / safe_name
    if not target.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "FILE_NOT_FOUND", "message": "Medical document could not be located."},
        )
    return decrypt_bytes(target.read_bytes())
