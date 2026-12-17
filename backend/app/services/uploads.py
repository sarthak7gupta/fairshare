from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile

from app.core.config import settings

MAX_RECEIPT_BYTES = 5 * 1024 * 1024
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}


def uploads_root() -> Path:
    root = Path(settings.UPLOAD_DIR)
    root.mkdir(parents=True, exist_ok=True)
    return root


async def save_receipt_upload(expense_id: str, file: UploadFile) -> str:
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Receipt must be JPEG, PNG, WebP, or PDF")

    ext = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "application/pdf": ".pdf",
    }[file.content_type]

    data = await file.read()
    if len(data) > MAX_RECEIPT_BYTES:
        raise HTTPException(status_code=400, detail="Receipt must be 5 MB or smaller")

    filename = f"{expense_id}_{uuid.uuid4().hex}{ext}"
    path = uploads_root() / filename
    path.write_bytes(data)
    return filename


def receipt_path(filename: str) -> Path:
    return uploads_root() / filename
