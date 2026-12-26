"""Resume text normalization and cleaning (pure, deterministic, zero logging of text)."""

from __future__ import annotations

import re
import unicodedata
from collections import Counter

_NULL_AND_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_HYPHEN_WRAP_RE = re.compile(r"([A-Za-z])-\s*\n\s*([a-z])")
_BULLET_LINE_RE = re.compile(r"^\s*[•▪●■◦‣▸–*]\s+")
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")
_MULTI_BLANK_RE = re.compile(r"\n{3,}")


def _remove_repeated_headers_footers(pages: list[str]) -> list[str]:
    """Drop identical short top/bottom lines repeated on 3+ pages."""
    if len(pages) < 3:
        return pages

    top_lines: Counter[str] = Counter()
    bottom_lines: Counter[str] = Counter()
    split_pages: list[list[str]] = []

    for text in pages:
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        split_pages.append(lines)
        if lines:
            if len(lines[0]) <= 80:
                top_lines[lines[0]] += 1
            if len(lines[-1]) <= 80:
                bottom_lines[lines[-1]] += 1

    repeated_tops = {line for line, count in top_lines.items() if count >= 3}
    repeated_bottoms = {line for line, count in bottom_lines.items() if count >= 3}

    cleaned_pages: list[str] = []
    for lines in split_pages:
        if lines and lines[0] in repeated_tops:
            lines = lines[1:]
        if lines and lines[-1] in repeated_bottoms:
            lines = lines[:-1]
        cleaned_pages.append("\n".join(lines))
    return cleaned_pages


def clean_resume_text(raw_text: str) -> str:
    if not raw_text:
        return ""
    text = unicodedata.normalize("NFKC", raw_text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u00ad", "")  # soft hyphen
    text = _NULL_AND_CTRL_RE.sub("", text)
    text = _HYPHEN_WRAP_RE.sub(r"\1\2", text)

    lines: list[str] = []
    for raw_line in text.split("\n"):
        line = _BULLET_LINE_RE.sub("- ", raw_line)
        line = _MULTI_SPACE_RE.sub(" ", line).strip()
        lines.append(line)

    normalized = "\n".join(lines)
    normalized = _MULTI_BLANK_RE.sub("\n\n", normalized)
    return normalized.strip()


def clean_pages(page_texts: list[str]) -> str:
    deduped = _remove_repeated_headers_footers(page_texts)
    cleaned = [clean_resume_text(p) for p in deduped if p and p.strip()]
    return "\n\n".join(c for c in cleaned if c).strip()
