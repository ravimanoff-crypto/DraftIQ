"""Standalone resume NLP orchestrator (spaCy PhraseMatcher + rule-based entity extraction)."""

from __future__ import annotations

import re
from typing import Any

from app.ai.confidence import (
    CONFIDENCE_FORMULA_SUMMARY,
    score_certification_confidence,
    score_education_confidence,
    score_experience_confidence,
    score_project_confidence,
)
from app.ai.section_parser import parse_resume_sections
from app.ai.skill_extractor import extract_skills_from_sections, get_matcher_bundle
from app.ai.text_cleaner import clean_resume_text

PARSER_VERSION = "2.0.0"

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b")
_LINKEDIN_RE = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9\-_%]+/?", re.IGNORECASE)
_GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9\-_]+/?", re.IGNORECASE)
_PORTFOLIO_RE = re.compile(r"https?://(?!(?:www\.)?(?:linkedin|github)\.com)[A-Za-z0-9.\-]+\.[A-Za-z]{2,}(?:/[^\s|,]*)?", re.IGNORECASE)

_YEAR_RANGE_RE = re.compile(
    r"\b((?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:19|20)\d{2}|present|current)\b",
    re.IGNORECASE,
)
_SINGLE_YEAR_RE = re.compile(r"\b((?:19|20)\d{2})\b")
_DEGREE_RE = re.compile(
    r"\b(B\.?\s?S\.?|B\.?\s?Tech\.?|B\.?\s?E\.?|B\.?\s?A\.?|M\.?\s?S\.?|M\.?\s?Tech\.?|M\.?\s?A\.?|MBA|Ph\.?\s?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Associate(?:'s)?|Diploma)\b",
    re.IGNORECASE,
)
_INSTITUTION_RE = re.compile(r"\b(University|Institute|College|School|Polytechnic|Academy)\b", re.IGNORECASE)
_ROLE_RE = re.compile(
    r"\b(Engineer|Developer|Architect|Scientist|Analyst|Manager|Lead|Intern|Consultant|Administrator|Designer|Specialist|Researcher)\b",
    re.IGNORECASE,
)
_CERT_KEYWORD_RE = re.compile(
    r"\b(AWS|Azure|Microsoft|Google|GCP|Oracle|Kubernetes|CKA|CKAD|PMP|Cisco|CompTIA|Coursera|Certified|Certification|Certificate|Fundamentals|Associate|Professional)\b",
    re.IGNORECASE,
)
_ACTION_VERB_RE = re.compile(
    r"\b(built|designed|implemented|created|developed|deployed|reduced|improved|automated|trained|parsed|launched)\b",
    re.IGNORECASE,
)


def _line_evidence(line: str, limit: int = 180) -> str:
    return line.strip()[:limit]


def _extract_contact(cleaned_text: str, sections: dict[str, Any], nlp, ner_model: str) -> dict[str, Any]:
    header_text = str(sections.get("header", "") or "")
    contact_sec = str(sections.get("contact", "") or "")
    search_pool = "\n".join(p for p in [header_text, contact_sec, cleaned_text[:400]] if p)

    def _wrap(value: str | None, evidence: str | None, confidence: float) -> dict[str, Any] | None:
        if not value:
            return None
        return {"value": value.strip(), "evidence": _line_evidence(evidence or value), "confidence": round(confidence, 2)}

    email_m = _EMAIL_RE.search(search_pool)
    phone_m = _PHONE_RE.search(search_pool)
    linkedin_m = _LINKEDIN_RE.search(search_pool)
    github_m = _GITHUB_RE.search(search_pool)
    portfolio_m = _PORTFOLIO_RE.search(search_pool)

    # Name: prefer spaCy PERSON entity from first 120 chars of header; fallback to first clean 2-4 word line.
    name_val, name_ev, name_conf = None, None, 0.0
    if header_text:
        first_lines = [ln.strip() for ln in header_text.splitlines() if ln.strip()][:3]
        if ner_model != "blank_en" and first_lines:
            doc = nlp(" ".join(first_lines[:2]))
            persons = [ent.text.strip() for ent in doc.ents if ent.label_ == "PERSON"]
            if persons:
                name_val, name_ev, name_conf = persons[0], first_lines[0], 0.88
        if not name_val and first_lines:
            top = first_lines[0]
            if (
                2 <= len(top.split()) <= 4
                and not _EMAIL_RE.search(top)
                and not re.search(r"\d", top)
                and all(part[:1].isupper() for part in top.split() if part[:1].isalpha())
            ):
                name_val, name_ev, name_conf = top, top, 0.72

    # Location: prefer City, ST pattern or spaCy GPE.
    loc_val, loc_ev, loc_conf = None, None, 0.0
    loc_m = re.search(r"\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s?(?:[A-Z]{2}|[A-Z][a-z]+))\b", search_pool)
    if loc_m:
        loc_val, loc_ev, loc_conf = loc_m.group(1), loc_m.group(0), 0.80
    elif ner_model != "blank_en" and header_text:
        doc = nlp(header_text[:250])
        gpes = [ent.text.strip() for ent in doc.ents if ent.label_ == "GPE"]
        if gpes:
            loc_val, loc_ev, loc_conf = gpes[0], gpes[0], 0.74

    phone_conf = 0.92 if (phone_m and re.search(r"phone|tel|mobile", search_pool, re.IGNORECASE)) else 0.84

    return {
        "name": _wrap(name_val, name_ev, name_conf),
        "email": _wrap(email_m.group(0) if email_m else None, email_m.group(0) if email_m else None, 0.95),
        "phone": _wrap(phone_m.group(0) if phone_m else None, phone_m.group(0) if phone_m else None, phone_conf),
        "location": _wrap(loc_val, loc_ev, loc_conf),
        "linkedin": _wrap(linkedin_m.group(0) if linkedin_m else None, linkedin_m.group(0) if linkedin_m else None, 0.96),
        "github": _wrap(github_m.group(0) if github_m else None, github_m.group(0) if github_m else None, 0.95),
        "portfolio": _wrap(portfolio_m.group(0) if portfolio_m else None, portfolio_m.group(0) if portfolio_m else None, 0.78),
    }


def _extract_education(sections: dict[str, Any]) -> list[dict[str, Any]]:
    raw = str(sections.get("education", "") or "").strip()
    if not raw:
        return []
    entries: list[dict[str, Any]] = []
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]

    for line in lines:
        deg_m = _DEGREE_RE.search(line)
        inst_m = _INSTITUTION_RE.search(line)
        period_m = _YEAR_RANGE_RE.search(line) or _SINGLE_YEAR_RE.search(line)
        parts = [p.strip() for p in re.split(r"\s*[-–—|]\s*", line) if p.strip()]

        degree = parts[0] if (deg_m and parts) else (deg_m.group(0) if deg_m else line)
        institution = None
        if len(parts) >= 2 and _INSTITUTION_RE.search(parts[1]):
            institution = _YEAR_RANGE_RE.sub("", parts[1]).strip(" ()-,")
        elif inst_m:
            institution = _YEAR_RANGE_RE.sub("", line).strip(" ()-,")

        period = period_m.group(0) if period_m else None
        conf = score_education_confidence(
            has_degree=bool(deg_m),
            has_institution=bool(inst_m),
            has_period=bool(period_m),
            in_section=True,
        )
        entries.append(
            {
                "degree": degree,
                "institution": institution,
                "period": period,
                "source": "rule_based",
                "evidence": _line_evidence(line),
                "confidence": conf,
            }
        )
    return entries


def _extract_experience(sections: dict[str, Any]) -> list[dict[str, Any]]:
    raw = str(sections.get("experience", "") or "").strip()
    if not raw:
        return []
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    entries: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for line in lines:
        is_bullet = line.startswith(("- ", "* "))
        if is_bullet and current is not None:
            current["highlights"].append(line[2:].strip())
            continue

        period_m = _YEAR_RANGE_RE.search(line)
        role_m = _ROLE_RE.search(line)
        stripped = _YEAR_RANGE_RE.sub("", line).strip(" ()-–—|")
        parts = [p.strip() for p in re.split(r"\s*[-–—|]\s*|\s+at\s+", stripped) if p.strip()]

        if current is not None and not (period_m or role_m):
            current["highlights"].append(line)
            continue

        title = parts[0] if parts else stripped
        org = parts[1] if len(parts) >= 2 else None
        current = {
            "title": title,
            "organization": org,
            "period": period_m.group(0) if period_m else None,
            "highlights": [],
            "source": "rule_based",
            "evidence": _line_evidence(line),
            "confidence": 0.0,
        }
        entries.append(current)

    for entry in entries:
        entry["confidence"] = score_experience_confidence(
            has_role=bool(_ROLE_RE.search(entry["title"])),
            has_org=bool(entry["organization"]),
            has_period=bool(entry["period"]),
            in_section=True,
            has_highlights=bool(entry["highlights"]),
        )
    return entries


def _extract_projects(sections: dict[str, Any], tech_skill_names: list[str]) -> list[dict[str, Any]]:
    raw = str(sections.get("projects", "") or "").strip()
    if not raw:
        return []
    entries: list[dict[str, Any]] = []

    for line in [ln.strip().lstrip("- ").strip() for ln in raw.splitlines() if ln.strip()]:
        sep_m = re.match(r"^([^:–—\-]{2,60})\s*[:–—\-]\s*(.+)$", line)
        if sep_m:
            name, desc = sep_m.group(1).strip(), sep_m.group(2).strip()
        else:
            name, desc = line[:60].strip(), line

        low = line.lower()
        used_tech = [t for t in tech_skill_names if re.search(rf"(?<![A-Za-z0-9_]){re.escape(t.lower())}(?![A-Za-z0-9_])", low)]
        conf = score_project_confidence(
            in_section=True,
            has_separator=bool(sep_m),
            has_tech_skill=bool(used_tech),
            has_action_verb=bool(_ACTION_VERB_RE.search(line)),
        )
        entries.append(
            {
                "name": name,
                "description": desc,
                "technologies": used_tech,
                "source": "rule_based",
                "evidence": _line_evidence(line),
                "confidence": conf,
            }
        )
    return entries


def _extract_certifications(sections: dict[str, Any]) -> list[dict[str, Any]]:
    raw = str(sections.get("certifications", "") or "").strip()
    if not raw:
        return []
    entries: list[dict[str, Any]] = []

    for line in [ln.strip().lstrip("- ").strip() for ln in raw.splitlines() if ln.strip()]:
        year_m = _SINGLE_YEAR_RE.search(line)
        issuer_m = _CERT_KEYWORD_RE.search(line)
        parts = [p.strip() for p in re.split(r"\s*[-–—|]\s*", _SINGLE_YEAR_RE.sub("", line)) if p.strip()]
        name = parts[0] if parts else line
        issuer = parts[1] if len(parts) >= 2 else (issuer_m.group(0) if issuer_m else None)
        conf = score_certification_confidence(
            in_section=True,
            has_issuer_keyword=bool(issuer_m),
            has_year=bool(year_m),
        )
        entries.append(
            {
                "name": name,
                "issuer": issuer,
                "year": year_m.group(1) if year_m else None,
                "source": "rule_based",
                "evidence": _line_evidence(line),
                "confidence": conf,
            }
        )
    return entries


def extract_resume_structured_data(
    raw_text: str,
    *,
    model_name: str = "en_core_web_sm",
) -> dict[str, Any]:
    """Run the complete standalone Phase 6 NLP pipeline on raw/cleaned resume text."""
    cleaned = clean_resume_text(raw_text)
    sections = parse_resume_sections(cleaned)
    nlp, ner_model, *_rest = get_matcher_bundle(model_name)

    technical_skills, soft_skills, skill_meta = extract_skills_from_sections(
        sections, cleaned, model_name=model_name
    )
    tech_names = [s["name"] for s in technical_skills]

    return {
        "contact": _extract_contact(cleaned, sections, nlp, ner_model),
        "technical_skills": technical_skills,
        "soft_skills": soft_skills,
        "education": _extract_education(sections),
        "experience": _extract_experience(sections),
        "projects": _extract_projects(sections, tech_names),
        "certifications": _extract_certifications(sections),
        "meta": {
            **skill_meta,
            "parser_version": PARSER_VERSION,
            "detected_headings": sections.get("detected_headings", []),
            "confidence_formula": CONFIDENCE_FORMULA_SUMMARY,
        },
    }
