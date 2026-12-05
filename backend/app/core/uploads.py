import re
from typing import Any

from fastapi import Request
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import Settings
from app.core.errors import AppError

# extensión -> (MIME reenviado, firmas mágicas; vacío = texto plano)
TYPES: dict[str, tuple[str, tuple[bytes, ...]]] = {
    "jpg": ("image/jpeg", (b"\xff\xd8\xff",)),
    "jpeg": ("image/jpeg", (b"\xff\xd8\xff",)),
    "png": ("image/png", (b"\x89PNG\r\n\x1a\n",)),
    "pdf": ("application/pdf", (b"%PDF-",)),
    "doc": ("application/msword", (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",)),
    "docx": (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        (b"PK\x03\x04",),
    ),
    "txt": ("text/plain", ()),
}
# MIME que un navegador envía legítimamente para cada extensión
CLIENT_MIMES = {
    "jpg": {"image/jpeg", "image/pjpeg"}, "jpeg": {"image/jpeg", "image/pjpeg"},
    "png": {"image/png"}, "pdf": {"application/pdf"},
    "doc": {"application/msword"}, "docx": {TYPES["docx"][0]}, "txt": {"text/plain"},
}
FIELD_RE = re.compile(r"[A-Za-z][A-Za-z0-9_.\[\]]{0,63}")
UNSAFE_RE = re.compile(r"[^A-Za-z0-9_-]")
TEXT_BAD = set(range(0, 9)) | set(range(14, 32))
SNIFF = 4096
OVERHEAD = 64 * 1024  # delimitadores y campos de texto del multipart

Files = list[tuple[str, tuple[str, Any, str]]]


def is_multipart(request: Request) -> bool:
    return request.headers.get("content-type", "").lower().startswith("multipart/form-data")


def sanitize_filename(raw: str) -> tuple[str, str]:
    """Nombre seguro (sin ruta, ASCII, un solo punto) y su extensión en minúsculas."""
    base = raw.replace("\\", "/").rsplit("/", 1)[-1]
    stem, _, ext = base.rpartition(".")
    ext = ext.lower()
    if ext not in TYPES:
        raise AppError(415, "unsupported_file_type", "Tipo de archivo no permitido.")
    stem = UNSAFE_RE.sub("_", stem).strip("_")[:80] or "archivo"
    return f"{stem}.{ext}", ext


def _check_content(head: bytes, ext: str) -> None:
    signatures = TYPES[ext][1]
    if signatures:
        ok = any(head.startswith(s) for s in signatures)
    else:
        ok = not any(b in TEXT_BAD for b in head)
    if not ok:
        raise AppError(415, "unsupported_file_type", "El contenido no coincide con el tipo.")


async def read_upload(
    request: Request, settings: Settings
) -> tuple[list[tuple[str, str]], Files]:
    """Valida el multipart y devuelve (campos de texto, archivos).

    Starlette vuelca a disco las partes grandes (spool): la memoria queda acotada y
    httpx reenvía los ficheros por trozos.
    """
    limit = settings.max_upload_parts
    try:
        form = await request.form(max_files=limit, max_fields=limit)
    except StarletteHTTPException:
        raise AppError(400, "invalid_upload", "Formulario multipart inválido.") from None
    try:
        items = form.multi_items()
        if len(items) > limit:
            raise AppError(400, "too_many_parts", "Demasiadas partes en la subida.")
        fields: list[tuple[str, str]] = []
        files: Files = []
        for key, value in items:
            if not FIELD_RE.fullmatch(key) and key.lower() != "jsession":
                raise AppError(400, "invalid_upload", "Nombre de campo inválido.")
            if key.lower() == "jsession":
                continue
            if not isinstance(value, UploadFile):
                fields.append((key, value))
                continue
            name, ext = sanitize_filename(value.filename or "")
            mime = (value.content_type or "").split(";")[0].strip().lower()
            if mime not in CLIENT_MIMES[ext]:
                raise AppError(415, "unsupported_file_type", "Tipo MIME no permitido.")
            if (value.size or 0) > settings.max_upload_bytes:
                raise AppError(413, "payload_too_large", "Archivo demasiado grande.")
            _check_content(await value.read(SNIFF), ext)
            await value.seek(0)
            files.append((key, (name, value.file, TYPES[ext][0])))
    except BaseException:
        await form.close()
        raise
    request.state.upload_form = form
    return fields, files


async def close_upload(request: Request) -> None:
    form = getattr(request.state, "upload_form", None)
    if form is not None:
        await form.close()
