"""PyMuPDF extraction with two-column reading-order sorting and scanned-page OCR fallback."""

from __future__ import annotations

from dataclasses import dataclass

from app.ai.ocr_engine import ocr_pdf_page
from app.ai.pdf_errors import (
    CorruptPdfError,
    EncryptedPdfError,
    NoTextExtractedError,
    OcrFailedError,
    OcrUnavailableError,
)
from app.ai.text_cleaner import clean_pages


@dataclass(frozen=True)
class ExtractionResult:
    cleaned_text: str
    page_count: int
    extraction_method: str  # "pymupdf" | "tesseract_ocr" | "hybrid"
    scanned_pages: list[int]
    ocr_pages: list[int]
    layout_hint: str  # "single_column" | "two_column"


def _alnum_count(text: str) -> int:
    return sum(1 for ch in text if ch.isalnum())


def _page_has_large_image(page, area_ratio_threshold: float = 0.5) -> bool:
    page_area = float(page.rect.width * page.rect.height)
    if page_area <= 0:
        return False
    for img in page.get_images(full=True):
        xref = img[0]
        for rect in page.get_image_rects(xref):
            if (float(rect.width * rect.height) / page_area) >= area_ratio_threshold:
                return True
    return False


def is_scanned_page(page, native_text: str, min_chars_threshold: int = 100) -> bool:
    char_count = _alnum_count(native_text)
    if char_count < min_chars_threshold:
        # Consider sparse text with large image OR nearly empty text as scanned.
        if _page_has_large_image(page) or char_count < 25:
            return True
    return False


def extract_page_blocks_reading_order(page) -> tuple[str, str]:
    """Extract text preserving two-column reading order when a clear vertical gutter exists."""
    raw_blocks = page.get_text("blocks")
    text_blocks = [
        b for b in raw_blocks if len(b) >= 7 and b[6] == 0 and str(b[4]).strip()
    ]
    if not text_blocks:
        return "", "single_column"

    width = float(page.rect.width) or 1.0
    midpoint = width * 0.45

    full_width: list[tuple] = []
    left_col: list[tuple] = []
    right_col: list[tuple] = []

    for block in text_blocks:
        x0, y0, x1, _y1, _txt = block[0], block[1], block[2], block[3], block[4]
        span = x1 - x0
        if span >= width * 0.65:
            full_width.append(block)
        elif x1 <= width * 0.58:
            left_col.append(block)
        elif x0 >= midpoint * 0.85:
            right_col.append(block)
        else:
            full_width.append(block)

    is_two_column = len(left_col) >= 2 and len(right_col) >= 2
    if not is_two_column:
        ordered = sorted(text_blocks, key=lambda b: (round(b[1], 1), round(b[0], 1)))
        return "\n".join(str(b[4]).strip() for b in ordered), "single_column"

    # Full-width top headers first, then entire left column top-to-bottom, then right column, then full-width footers.
    min_col_y = min(b[1] for b in (left_col + right_col))
    max_col_y = max(b[3] for b in (left_col + right_col))
    headers = sorted([b for b in full_width if b[3] <= min_col_y + 12], key=lambda b: b[1])
    footers = sorted([b for b in full_width if b[1] >= max_col_y - 12], key=lambda b: b[1])
    middle = [b for b in full_width if b not in headers and b not in footers]

    ordered = (
        headers
        + sorted(left_col, key=lambda b: b[1])
        + sorted(right_col, key=lambda b: b[1])
        + sorted(middle, key=lambda b: b[1])
        + footers
    )
    return "\n".join(str(b[4]).strip() for b in ordered), "two_column"


def extract_pdf_text(
    data: bytes,
    *,
    ocr_min_chars_threshold: int = 100,
    ocr_render_dpi: int = 200,
    tesseract_cmd: str = "",
) -> ExtractionResult:
    try:
        import pymupdf
    except ImportError as exc:
        raise CorruptPdfError() from exc

    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise CorruptPdfError() from exc

    try:
        if doc.is_encrypted:
            raise EncryptedPdfError()

        page_texts: list[str] = []
        scanned_pages: list[int] = []
        ocr_pages: list[int] = []
        saw_two_column = False
        saw_ocr_unavailable = False
        saw_ocr_failed = False

        for index in range(doc.page_count):
            page = doc.load_page(index)
            native_text, page_layout = extract_page_blocks_reading_order(page)
            if page_layout == "two_column":
                saw_two_column = True

            if is_scanned_page(page, native_text, min_chars_threshold=ocr_min_chars_threshold):
                scanned_pages.append(index)
                try:
                    ocr_text = ocr_pdf_page(
                        page, tesseract_cmd=tesseract_cmd, dpi=ocr_render_dpi
                    )
                    if _alnum_count(ocr_text) >= _alnum_count(native_text):
                        page_texts.append(ocr_text)
                        ocr_pages.append(index)
                    else:
                        page_texts.append(native_text)
                except OcrUnavailableError:
                    saw_ocr_unavailable = True
                    page_texts.append(native_text)
                except OcrFailedError:
                    saw_ocr_failed = True
                    page_texts.append(native_text)
            else:
                page_texts.append(native_text)

        cleaned = clean_pages(page_texts)
        if _alnum_count(cleaned) < 10:
            if saw_ocr_unavailable:
                raise OcrUnavailableError()
            if saw_ocr_failed:
                raise OcrFailedError()
            raise NoTextExtractedError()

        if len(ocr_pages) == 0:
            method = "pymupdf"
        elif len(ocr_pages) == doc.page_count:
            method = "tesseract_ocr"
        else:
            method = "hybrid"

        return ExtractionResult(
            cleaned_text=cleaned,
            page_count=doc.page_count,
            extraction_method=method,
            scanned_pages=scanned_pages,
            ocr_pages=ocr_pages,
            layout_hint="two_column" if saw_two_column else "single_column",
        )
    finally:
        doc.close()
