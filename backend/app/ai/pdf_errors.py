"""Typed errors raised by PDF validation, extraction, and OCR modules."""


class PipelineError(Exception):
    """Base exception for PDF/OCR/parsing pipeline errors."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class EmptyPdfError(PipelineError):
    def __init__(self) -> None:
        super().__init__("EMPTY_FILE", "The uploaded file is empty.")


class FileTooLargeError(PipelineError):
    def __init__(self, max_mb: int) -> None:
        super().__init__("FILE_TOO_LARGE", f"Uploaded PDF exceeds the {max_mb} MB limit.")


class InvalidPdfSignatureError(PipelineError):
    def __init__(self) -> None:
        super().__init__("UNSUPPORTED_MEDIA_TYPE", "Only valid PDF files are accepted.")


class EncryptedPdfError(PipelineError):
    def __init__(self) -> None:
        super().__init__(
            "PDF_ENCRYPTED",
            "Password-protected PDFs are not supported. Upload an unlocked PDF.",
        )


class CorruptPdfError(PipelineError):
    def __init__(self) -> None:
        super().__init__("PDF_CORRUPT", "The PDF file appears corrupted or unreadable.")


class TooManyPagesError(PipelineError):
    def __init__(self, page_count: int, max_pages: int) -> None:
        super().__init__(
            "PDF_TOO_MANY_PAGES",
            f"PDF has {page_count} pages, exceeding the limit of {max_pages} pages.",
        )


class OcrUnavailableError(PipelineError):
    def __init__(self) -> None:
        super().__init__(
            "OCR_UNAVAILABLE",
            "This PDF appears scanned, and Tesseract OCR is not installed on the server.",
        )


class OcrFailedError(PipelineError):
    def __init__(self) -> None:
        super().__init__(
            "OCR_FAILED",
            "OCR could not extract readable text from this document.",
        )


class NoTextExtractedError(PipelineError):
    def __init__(self) -> None:
        super().__init__(
            "NO_TEXT_EXTRACTED",
            "No readable text was found in this PDF.",
        )
