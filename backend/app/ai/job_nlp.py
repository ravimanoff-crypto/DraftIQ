"""Standalone job-description NLP extractor reusing the exact resume skill taxonomy and spaCy PhraseMatcher."""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

from app.ai.skill_extractor import (
    _passes_disambiguation,
    _suppress_overlapping_matches,
    get_matcher_bundle,
)
from app.ai.text_cleaner import clean_resume_text

PARSER_VERSION = "1.0.0"

_JD_SECTION_PATTERNS: dict[str, re.Pattern[str]] = {
    "responsibilities": re.compile(
        r"^(?:key\s+)?(?:responsibilities|duties|what\s+you(?:'ll|\s+will)\s+do|role\s+overview|day[\s-]to[\s-]day|the\s+role)\s*:?$",
        re.IGNORECASE,
    ),
    "required": re.compile(
        r"^(?:required(?:\s+qualifications|\s+skills|\s+experience)?|must[\s-]haves?|minimum\s+qualifications|requirements?|what\s+you\s+bring|qualifications?|essential\s+skills)\s*:?$",
        re.IGNORECASE,
    ),
    "preferred": re.compile(
        r"^(?:preferred(?:\s+qualifications|\s+skills|\s+experience)?|nice[\s-]to[\s-]haves?|bonus(?:\s+points|\s+skills)?|good\s+to\s+have|plus(?:es)?|desired\s+skills|optional)\s*:?$",
        re.IGNORECASE,
    ),
    "education": re.compile(r"^(?:education|academic\s+requirements?)\s*:?$", re.IGNORECASE),
    "certifications": re.compile(
        r"^(?:certifications?|licenses?(?:\s+&\s+certifications?)?)\s*:?$", re.IGNORECASE
    ),
}

_PREFERRED_LINE_CUE_RE = re.compile(
    r"\b(?:preferred|nice[\s-]to[\s-]have|bonus|a\s+plus|is\s+a\s+plus|plus:|good\s+to\s+have|familiarity\s+with|exposure\s+to|optional|advantage)\b",
    re.IGNORECASE,
)
_REQUIRED_LINE_CUE_RE = re.compile(
    r"\b(?:required|must[\s-]have|must\s+know|minimum|essential|strong\s+experience|proficient\s+in|hands[\s-]on\s+experience|expertise\s+in|proven\s+experience)\b",
    re.IGNORECASE,
)
_EDUCATION_RE = re.compile(
    r"\b(?:B\.?\s?S\.?|B\.?\s?Tech\.?|B\.?\s?E\.?|B\.?\s?A\.?|M\.?\s?S\.?|M\.?\s?Tech\.?|MBA|Ph\.?\s?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Associate(?:'s)?|degree\s+in|equivalent\s+(?:practical\s+)?experience)\b",
    re.IGNORECASE,
)
_EXPERIENCE_YEARS_RE = re.compile(
    r"\b(\d{1,2})\s*(?:\+|plus)?\s*(?:[-–—]|to)?\s*(\d{1,2})?\s*\+?\s*years?(?:\s+of)?(?:\s+[a-z\-/]+){0,3}\s*(?:experience|working|building|in)?\b",
    re.IGNORECASE,
)
_CERT_RE = re.compile(
    r"\b(?:AWS\s+Certified[^\n,;.]*|Azure\s+(?:Certified|Solutions|Developer)[^\n,;.]*|Google\s+Cloud\s+(?:Certified|Associate|Professional)[^\n,;.]*|Oracle\s+Certified[^\n,;.]*|CISSP|CompTIA\s+[A-Za-z0-9+]+|CKA|CKAD|PMP|Scrum\s+Master|CSPO|Certified\s+[A-Za-z0-9\s\-]{2,40}|certification\s+in\s+[A-Za-z0-9\s\-]{2,40})\b",
    re.IGNORECASE,
)
_RESP_VERB_RE = re.compile(
    r"^(?:design|build|develop|maintain|own|lead|collaborate|implement|architect|optimize|automate|deploy|review|monitor|write|ship|mentor|partner|analyze|train|evaluate|troubleshoot|create|deliver|support)\b",
    re.IGNORECASE,
)
_KEYWORD_TOKEN_RE = re.compile(r"\b[a-z][a-z0-9\-\+\.#/]{2,}\b")
_STOPWORDS = frozenset(
    {
        "the", "and", "for", "with", "that", "this", "from", "your", "you", "will", "are",
        "our", "have", "has", "not", "but", "all", "can", "into", "using", "used", "work",
        "working", "team", "teams", "role", "ability", "experience", "years", "year",
        "strong", "good", "great", "preferred", "required", "must", "plus", "bonus",
        "nice", "looking", "help", "across", "high", "new", "their", "them", "they",
        "who", "what", "when", "where", "how", "more", "most", "other", "such", "both",
        "about", "well", "also", "including", "within", "through", "over", "under",
        "degree", "bachelor", "master", "equivalent", "company", "engineering", "engineer",
        "skills", "skill", "knowledge", "understanding", "familiarity", "exposure",
        "minimum", "qualifications", "requirements", "responsibilities", "preferred",
    }
)


def _match_jd_heading(line: str) -> str | None:
    stripped = line.strip(" \t:-–—|")
    if not stripped or len(stripped) > 54 or stripped.endswith("."):
        return None
    for name, pattern in _JD_SECTION_PATTERNS.items():
        if pattern.match(stripped):
            return name
    return None


def _split_jd_sections(cleaned_text: str) -> dict[str, list[str]]:
    buckets: dict[str, list[str]] = {
        "overview": [],
        "responsibilities": [],
        "required": [],
        "preferred": [],
        "education": [],
        "certifications": [],
    }
    current = "overview"
    for line in cleaned_text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        heading = _match_jd_heading(stripped)
        if heading is not None:
            current = heading
            continue
        buckets[current].append(stripped)
    return buckets


def _infer_experience_level(min_years: int | None, title: str) -> str | None:
    low_title = title.lower()
    if any(k in low_title for k in ("staff", "principal", "lead", "head of", "architect")):
        return "lead"
    if any(k in low_title for k in ("senior", "sr.", "sr ")):
        return "senior"
    if any(k in low_title for k in ("junior", "jr.", "jr ", "entry", "intern", "graduate")):
        return "entry"
    if min_years is None:
        return None
    if min_years >= 7:
        return "lead"
    if min_years >= 5:
        return "senior"
    if min_years >= 2:
        return "mid"
    return "entry"


def _extract_jd_skills(
    buckets: dict[str, list[str]],
    cleaned_text: str,
    model_name: str,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, str]]:
    """Reuse exact resume taxonomy & spaCy PhraseMatcher to split mandatory vs preferred skills."""
    nlp, ner_model, matcher, entry_by_slug, canonical_lookup, version = get_matcher_bundle(model_name)
    full_lower = cleaned_text.lower()

    # Track per-slug evidence across mandatory vs preferred classification.
    classified: dict[str, dict[str, Any]] = {}

    for section_name, lines in buckets.items():
        for raw_line in lines:
            # Split multi-sentence prose lines so a trailing "bonus" / "preferred" sentence does not
            # downgrade mandatory skills in earlier sentences of the same paragraph.
            sublines = [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", raw_line) if s.strip()] or [raw_line]
            for line in sublines:
                doc = nlp(line)
                matches = matcher(doc)
                line_candidates: list[dict[str, Any]] = []

                for match_id, start, end in matches:
                    slug = nlp.vocab.strings[match_id]
                    entry = entry_by_slug[slug]
                    span = doc[start:end]
                    # Map JD 'required'/'preferred' sections to 'skills' context for ambiguous short tokens (C, R, Go).
                    mapped_section = "skills" if section_name in {"required", "preferred"} else section_name
                    accepted, _has_clue = _passes_disambiguation(
                        text=line,
                        matched_text=span.text,
                        start_char=span.start_char,
                        end_char=span.end_char,
                        entry=entry,
                        section_name=mapped_section,
                        full_text_lower=full_lower,
                    )
                    if not accepted:
                        continue
                    line_candidates.append(
                        {
                            "slug": slug,
                            "entry": entry,
                            "matched_term": span.text,
                            "is_canonical": span.text.lower() == canonical_lookup[slug],
                            "start_char": span.start_char,
                            "end_char": span.end_char,
                            "line": line[:180],
                        }
                    )

                for cand in _suppress_overlapping_matches(line_candidates):
                    # Decide requirement_type: preferred line/section unless explicitly required cue overrides.
                    if section_name == "preferred":
                        req_type = "required" if _REQUIRED_LINE_CUE_RE.search(line) and not _PREFERRED_LINE_CUE_RE.search(line) else "preferred"
                    elif _PREFERRED_LINE_CUE_RE.search(line):
                        req_type = "preferred"
                    elif section_name == "required" or _REQUIRED_LINE_CUE_RE.search(line):
                        req_type = "required"
                    else:
                        # Default unlabelled skills in JD overview/responsibilities to required.
                        req_type = "required"

                    existing = classified.get(cand["slug"])
                    if existing is None:
                        entry = cand["entry"]
                        confidence = 0.90 if cand["is_canonical"] else 0.82
                        if section_name in {"required", "preferred"}:
                            confidence = min(0.96, confidence + 0.05)
                        classified[cand["slug"]] = {
                            "slug": entry.slug,
                            "name": entry.name,
                            "category": entry.category,
                            "kind": entry.kind,
                            "matched_term": cand["matched_term"],
                            "requirement_type": req_type,
                            "weight": 1.0 if req_type == "required" else 0.6,
                            "source": "spacy_phrasematcher",
                            "evidence": cand["line"],
                            "confidence": round(confidence, 2),
                        }
                    elif req_type == "required" and existing["requirement_type"] == "preferred":
                        # Promote to mandatory if the same skill is required anywhere in the JD.
                        existing["requirement_type"] = "required"
                        existing["weight"] = 1.0
                        existing["evidence"] = cand["line"]

    mandatory = sorted(
        [v for v in classified.values() if v["requirement_type"] == "required"],
        key=lambda x: (-x["confidence"], x["name"].lower()),
    )
    preferred = sorted(
        [v for v in classified.values() if v["requirement_type"] == "preferred"],
        key=lambda x: (-x["confidence"], x["name"].lower()),
    )
    meta = {"engine": "spacy_phrasematcher", "ner_model": ner_model, "taxonomy_version": version}
    return mandatory, preferred, meta


def _extract_education(buckets: dict[str, list[str]], all_lines: list[str]) -> list[dict[str, Any]]:
    pool = buckets["education"] + [ln for ln in all_lines if ln not in buckets["education"]]
    results: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line in pool:
        if not _EDUCATION_RE.search(line):
            continue
        norm = line.lower().strip()
        if norm in seen:
            continue
        seen.add(norm)
        req_type = "preferred" if _PREFERRED_LINE_CUE_RE.search(line) else "required"
        results.append(
            {
                "requirement": line.lstrip("- ").strip()[:180],
                "requirement_type": req_type,
                "evidence": line[:180],
                "confidence": 0.90 if line in buckets["education"] else 0.80,
            }
        )
    return results


def _extract_experience(all_lines: list[str], title: str) -> dict[str, Any]:
    phrases: list[dict[str, Any]] = []
    min_years: int | None = None
    max_years: int | None = None

    for line in all_lines:
        for match in _EXPERIENCE_YEARS_RE.finditer(line):
            first = int(match.group(1))
            second = int(match.group(2)) if match.group(2) else None
            if first > 25 or (second is not None and second > 30):
                continue
            if min_years is None or first < min_years:
                min_years = first
            if second is not None:
                max_years = max(max_years or second, second)
            phrases.append(
                {
                    "text": match.group(0).strip(),
                    "evidence": line[:180],
                    "confidence": 0.90,
                }
            )

    return {
        "min_years": min_years,
        "max_years": max_years,
        "level_hint": _infer_experience_level(min_years, title),
        "mentions": phrases[:5],
    }


def _extract_responsibilities(buckets: dict[str, list[str]], all_lines: list[str]) -> list[str]:
    source = buckets["responsibilities"]
    if not source:
        source = [
            ln for ln in all_lines
            if ln.startswith(("- ", "* ")) and _RESP_VERB_RE.search(ln.lstrip("-* ").strip())
        ]
    items: list[str] = []
    seen: set[str] = set()
    for line in source:
        cleaned = line.lstrip("-* ").strip()
        if len(cleaned) < 12:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            items.append(cleaned[:220])
    return items[:15]


def _extract_certifications(buckets: dict[str, list[str]], all_lines: list[str]) -> list[dict[str, Any]]:
    pool = buckets["certifications"] + [ln for ln in all_lines if ln not in buckets["certifications"]]
    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line in pool:
        for match in _CERT_RE.finditer(line):
            val = match.group(0).strip(" .;,")
            if val.lower() in seen:
                continue
            seen.add(val.lower())
            req_type = "preferred" if (line in buckets["preferred"] or _PREFERRED_LINE_CUE_RE.search(line)) else "required"
            found.append(
                {
                    "name": val[:120],
                    "requirement_type": req_type,
                    "evidence": line[:180],
                    "confidence": 0.92 if line in buckets["certifications"] else 0.84,
                }
            )
    return found


def _extract_keywords(cleaned_text: str, title: str, limit: int = 15) -> list[str]:
    combined = f"{title}\n{cleaned_text}".lower()
    tokens = [t for t in _KEYWORD_TOKEN_RE.findall(combined) if t not in _STOPWORDS and not t.isdigit()]
    counts = Counter(tokens)
    # Deterministic tie-breaking by frequency desc then alpha.
    ranked = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    return [word for word, _count in ranked[:limit]]


def extract_job_structured_data(
    *,
    title: str,
    raw_description: str,
    company: str | None = None,
    model_name: str = "en_core_web_sm",
) -> dict[str, Any]:
    cleaned = clean_resume_text(raw_description)
    buckets = _split_jd_sections(cleaned)
    all_lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]

    mandatory_skills, preferred_skills, skill_meta = _extract_jd_skills(
        buckets, cleaned, model_name=model_name
    )

    return {
        "title": title.strip(),
        "company": company.strip() if company else None,
        "mandatory_skills": mandatory_skills,
        "preferred_skills": preferred_skills,
        "education": _extract_education(buckets, all_lines),
        "experience": _extract_experience(all_lines, title),
        "responsibilities": _extract_responsibilities(buckets, all_lines),
        "certifications": _extract_certifications(buckets, all_lines),
        "keywords": _extract_keywords(cleaned, title),
        "meta": {
            **skill_meta,
            "parser_version": PARSER_VERSION,
        },
    }
