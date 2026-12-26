"""Deterministic generator for fictional synthetic test resumes (ZERO real user data).

Generates:
  - single_column.pdf  : clean 1-column backend engineer resume
  - two_column.pdf     : 2-column layout (left rail + right rail)
  - scanned.pdf        : rasterized image-only PDF (no selectable text layer)
  - broken.pdf         : valid %PDF- header followed by corrupted bytes
  - encrypted.pdf      : AES-256 password-protected PDF
  - empty.pdf          : 0-byte file
  - not_a_pdf.pdf      : plain text disguised with .pdf extension
  - too_many_pages.pdf : 16 pages (exceeds default 15-page limit)

Usage (once Python 3.12 + PyMuPDF are installed):
    python -m tests.fixtures.generate_resumes --out tests/fixtures/generated
"""

from __future__ import annotations

import argparse
from pathlib import Path


def build_single_column_pdf() -> bytes:
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page(width=612, height=792)

    lines = [
        ("Jordan Example", 18, True),
        ("jordan.example@invalid.test | 555-010-2026 | Fictional City", 10, False),
        ("", 8, False),
        ("PROFESSIONAL SUMMARY", 12, True),
        ("Fictional backend software engineer building REST APIs with Python, FastAPI,", 10, False),
        ("PostgreSQL, and automated Pytest suites.", 10, False),
        ("", 8, False),
        ("EXPERIENCE", 12, True),
        ("Software Engineer - ExampleTech Labs (2024 - Present)", 10, True),
        ("• Built modular FastAPI services and Alembic migrations.", 10, False),
        ("• Added Pytest integration tests covering auth and tenant isolation.", 10, False),
        ("", 8, False),
        ("SKILLS", 12, True),
        ("Python, FastAPI, PostgreSQL, SQLAlchemy, Alembic, Pytest, Git, Docker", 10, False),
        ("", 8, False),
        ("EDUCATION", 12, True),
        ("B.S. Computer Science - Fictional State University (2019 - 2023)", 10, False),
        ("", 8, False),
        ("PROJECTS", 12, True),
        ("DocSample - Synthetic PDF parsing and section-detection demo.", 10, False),
    ]

    y = 56
    for text, size, bold in lines:
        if text:
            font = "hebo" if bold else "helv"
            page.insert_text((50, y), text, fontsize=size, fontname=font)
        y += size + 7

    try:
        return doc.tobytes()
    finally:
        doc.close()


def build_two_column_pdf() -> bytes:
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page(width=612, height=792)

    # Full-width top header
    page.insert_text((44, 52), "Riley Placeholder", fontsize=20, fontname="hebo")
    page.insert_text((44, 72), "Full-Stack Developer (Fictional Sample Resume)", fontsize=10, fontname="helv")

    # Left column (x: 44..210)
    left = [
        ("CONTACT", True),
        ("riley@invalid.test", False),
        ("555-019-9999", False),
        ("", False),
        ("SKILLS", True),
        ("React, Tailwind CSS", False),
        ("Python, FastAPI", False),
        ("PostgreSQL, Vitest", False),
        ("", False),
        ("EDUCATION", True),
        ("B.Tech CS", False),
        ("Sample Institute", False),
    ]
    ly = 115
    for text, bold in left:
        if text:
            page.insert_text((44, ly), text, fontsize=10, fontname="hebo" if bold else "helv")
        ly += 18

    # Right column (x: 260..568)
    right = [
        ("SUMMARY", True),
        ("Fictional developer building accessible React", False),
        ("interfaces backed by FastAPI and PostgreSQL.", False),
        ("", False),
        ("EXPERIENCE", True),
        ("Web Engineer - DemoCorp (2023 - Present)", True),
        ("- Designed monochrome React components.", False),
        ("- Implemented JWT auth and rate limiting.", False),
        ("", False),
        ("CERTIFICATIONS", True),
        ("Fictional Cloud Fundamentals (2025)", False),
    ]
    ry = 115
    for text, bold in right:
        if text:
            page.insert_text((260, ry), text, fontsize=10, fontname="hebo" if bold else "helv")
        ry += 18

    try:
        return doc.tobytes()
    finally:
        doc.close()


def build_scanned_pdf() -> bytes:
    """Create an image-only PDF by rasterizing the single-column resume (zero text layer)."""
    import pymupdf

    source_bytes = build_single_column_pdf()
    src = pymupdf.open(stream=source_bytes, filetype="pdf")
    dst = pymupdf.open()
    try:
        for page in src:
            pix = page.get_pixmap(dpi=150, alpha=False)
            new_page = dst.new_page(width=page.rect.width, height=page.rect.height)
            new_page.insert_image(new_page.rect, stream=pix.tobytes("png"))
        return dst.tobytes()
    finally:
        src.close()
        dst.close()


def build_broken_pdf() -> bytes:
    return b"%PDF-1.7\n%CORRUPTED_FIXTURE\n1 0 obj\n<< /Type /Catalog /Broken >>>\nstream\n\x00\xff\xfeGARBAGE"


def build_encrypted_pdf(password: str = "FictionalLock!2026") -> bytes:
    import pymupdf

    raw = build_single_column_pdf()
    doc = pymupdf.open(stream=raw, filetype="pdf")
    try:
        return doc.tobytes(
            encryption=pymupdf.PDF_ENCRYPT_AES_256,
            user_pw=password,
            owner_pw=f"{password}_owner",
        )
    finally:
        doc.close()


def build_empty_pdf() -> bytes:
    return b""


def build_not_a_pdf() -> bytes:
    return b"Hello, I am plain text disguised with a .pdf extension."


def build_too_many_pages_pdf(page_count: int = 16) -> bytes:
    import pymupdf

    doc = pymupdf.open()
    try:
        for i in range(page_count):
            page = doc.new_page(width=612, height=792)
            page.insert_text((50, 72), f"Fictional filler page {i + 1}", fontsize=12)
        return doc.tobytes()
    finally:
        doc.close()


def write_all_fixtures(out_dir: str | Path) -> list[Path]:
    target = Path(out_dir)
    target.mkdir(parents=True, exist_ok=True)
    files = {
        "single_column.pdf": build_single_column_pdf(),
        "two_column.pdf": build_two_column_pdf(),
        "scanned.pdf": build_scanned_pdf(),
        "broken.pdf": build_broken_pdf(),
        "encrypted.pdf": build_encrypted_pdf(),
        "empty.pdf": build_empty_pdf(),
        "not_a_pdf.pdf": build_not_a_pdf(),
        "too_many_pages.pdf": build_too_many_pages_pdf(),
    }
    written: list[Path] = []
    for name, content in files.items():
        path = target / name
        path.write_bytes(content)
        written.append(path)
    return written


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate fictional synthetic PDF resume fixtures.")
    parser.add_argument(
        "--out",
        default="tests/fixtures/generated",
        help="Output directory (gitignored by *.pdf).",
    )
    args = parser.parse_args()
    written = write_all_fixtures(args.out)
    for path in written:
        print(f"Wrote {path} ({path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
