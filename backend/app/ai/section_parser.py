"""Rule-based resume section detector and lightweight contact extractor."""

from __future__ import annotations

import re

SECTION_PATTERNS: dict[str, re.Pattern[str]] = {
    "summary": re.compile(
        r"^(?:professional\s+)?(?:summary|profile|objective|about(?:\s+me)?)\s*:?$",
        re.IGNORECASE,
    ),
    "experience": re.compile(
        r"^(?:work\s+|professional\s+|relevant\s+)?(?:experience|employment(?:\s+history)?|work\s+history)\s*:?$",
        re.IGNORECASE,
    ),
    "education": re.compile(
        r"^(?:education|academic\s+background|academics)\s*:?$",
        re.IGNORECASE,
    ),
    "skills": re.compile(
        r"^(?:technical\s+)?(?:skills|core\s+competencies|technologies|tech\s+stack|tools)\s*:?$",
        re.IGNORECASE,
    ),
    "projects": re.compile(
        r"^(?:selected\s+|personal\s+|key\s+)?projects\s*:?$",
        re.IGNORECASE,
    ),
    "certifications": re.compile(
        r"^(?:certifications?|licenses?(?:\s+&\s+certifications?)?|credentials)\s*:?$",
        re.IGNORECASE,
    ),
    "contact": re.compile(
        r"^(?:contact(?:\s+info(?:rmation)?)?|details)\s*:?$",
        re.IGNORECASE,
    ),
}

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b")


def _match_heading(line: str) -> str | None:
    stripped = line.strip(" \t:-–—|")
    if not stripped or len(stripped) > 48 or stripped.endswith("."):
        return None
    for section_name, pattern in SECTION_PATTERNS.items():
        if pattern.match(stripped):
            return section_name
    return None


def parse_resume_sections(cleaned_text: str) -> dict:
    """Split cleaned resume text into structured sections (pure, never logs contents)."""
    sections: dict[str, list[str]] = {
        "header": [],
        "summary": [],
        "experience": [],
        "education": [],
        "skills": [],
        "projects": [],
        "certifications": [],
        "contact": [],
    }
    detected_headings: list[str] = []
    current = "header"

    for line in cleaned_text.splitlines():
        heading = _match_heading(line)
        if heading is not None:
            current = heading
            if heading not in detected_headings:
                detected_headings.append(heading)
            continue
        sections[current].append(line)

    email_match = _EMAIL_RE.search(cleaned_text)
    phone_match = _PHONE_RE.search(cleaned_text)

    result: dict = {
        key: "\n".join(lines).strip()
        for key, lines in sections.items()
        if "\n".join(lines).strip()
    }
    result["detected_headings"] = detected_headings
    result["contact_detected"] = {
        "email": email_match.group(0) if email_match else None,
        "phone": phone_match.group(0) if phone_match else None,
    }
    return result
