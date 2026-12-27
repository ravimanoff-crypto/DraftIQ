"""Tesseract OCR wrapper with safe binary detection and graceful fallback."""

from __future__ import annotations

import io
import shutil
from pathlib import Path

from app.ai.pdf_errors import OcrFailedError, OcrUnavailableError

_DEFAULT_WINDOWS_TESSERACT = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
_MAX_OCR_PIXELS = 16_000_000  # ~16 MP cap prevents PDF decompression-bomb OOM


def _safe_render_dpi(page, requested_dpi: int) -> int:
    width_in = max(0.1, float(page.rect.width) / 72.0)
    height_in = max(0.1, float(page.rect.height) / 72.0)
    projected_pixels = (width_in * requested_dpi) * (height_in * requested_dpi)
    if projected_pixels <= _MAX_OCR_PIXELS:
        return requested_dpi
    scale = (_MAX_OCR_PIXELS / projected_pixels) ** 0.5
    return max(72, int(requested_dpi * scale))


def resolve_tesseract_cmd(configured_path: str = "") -> str | None:
    if configured_path:
        candidate = Path(configured_path)
        if candidate.is_file():
            return str(candidate)
    found = shutil.which("tesseract")
    if found:
        return found
    if _DEFAULT_WINDOWS_TESSERACT.is_file():
        return str(_DEFAULT_WINDOWS_TESSERACT)
    return None


def is_ocr_available(configured_path: str = "") -> bool:
    if resolve_tesseract_cmd(configured_path) is None:
        return False
    try:
        import PIL.Image  # noqa: F401
        import pytesseract  # noqa: F401
        return True
    except ImportError:
        return False


def ocr_pdf_page(page, *, tesseract_cmd: str = "", dpi: int = 200) -> str:
    """Render a PyMuPDF page to grayscale image and extract text using Tesseract OCR."""
    binary = resolve_tesseract_cmd(tesseract_cmd)
    if binary is None:
        raise OcrUnavailableError()

    try:
        import pymupdf
        import pytesseract
        from PIL import Image
    except ImportError as exc:
        raise OcrUnavailableError() from exc

    pytesseract.pytesseract.tesseract_cmd = binary
    try:
        effective_dpi = _safe_render_dpi(page, dpi)
        pixmap = page.get_pixmap(dpi=effective_dpi, colorspace=pymupdf.csGRAY, alpha=False)
        image = Image.open(io.BytesIO(pixmap.tobytes("png")))
        text = pytesseract.image_to_string(image)
        return text or ""
    except OcrUnavailableError:
        raise
    except Exception as exc:
        raise OcrFailedError() from exc
