import re
import uuid
from fastapi import HTTPException, status
from app.config import get_settings
from app.db import get_supabase_admin

ALLOWED_MEDIA_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
ALLOWED_DOC_EXTENSIONS = {"pdf", "jpg", "jpeg", "png", "webp"}


def _sanitize_filename(filename: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "_", filename.strip())
    return cleaned[:120] or "file"


def _validate_extension(filename: str, allowed: set[str]) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(allowed))}",
        )
    return ext


def create_signed_upload_url(bucket: str, folder: str, filename: str) -> dict:
    allowed = ALLOWED_MEDIA_EXTENSIONS if bucket == "residence-media" else ALLOWED_DOC_EXTENSIONS
    _validate_extension(filename, allowed)
    safe_name = _sanitize_filename(filename)
    file_path = f"{folder}/{uuid.uuid4().hex}_{safe_name}"

    sb = get_supabase_admin()
    try:
        res = sb.storage.from_(bucket).create_signed_upload_url(file_path)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create signed upload URL: {exc}",
        ) from exc

    signed_url = res.get("signed_url") or res.get("signedUrl") or res.get("url")
    token = res.get("token")
    settings = get_settings()
    if signed_url and signed_url.startswith("/"):
        signed_url = f"{settings.supabase_url.rstrip('/')}/storage/v1{signed_url}"

    result = {
        "bucket": bucket,
        "file_path": file_path,
        "signed_url": signed_url,
        "token": token,
    }
    if bucket == "residence-media":
        result["public_url"] = sb.storage.from_(bucket).get_public_url(file_path)
    return result


def create_signed_download_url(bucket: str, file_path: str, expires_in: int = 300) -> str:
    if not file_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File path missing")
    sb = get_supabase_admin()
    try:
        res = sb.storage.from_(bucket).create_signed_url(file_path, expires_in)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to mint signed preview URL: {exc}",
        ) from exc

    signed_url = res.get("signedURL") or res.get("signed_url") or res.get("signedUrl")
    if not signed_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Storage did not return a signed URL",
        )
    return signed_url
