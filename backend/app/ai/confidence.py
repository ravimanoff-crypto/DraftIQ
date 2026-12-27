"""Transparent, auditable additive confidence-scoring rubrics for NLP extraction."""

from __future__ import annotations

CONFIDENCE_FORMULA_SUMMARY = {
    "skills": (
        "base (0.55 canonical / 0.50 synonym / 0.40 ambiguous-short) "
        "+ section (0.25 skills / 0.18 experience|projects / 0.12 summary|education|certs / 0.08 other) "
        "+ multi_mention (0.12 multi-section / 0.06 repeated) "
        "+ context_clue (0.08); capped at 0.99 for automated extraction (1.00 reserved for manual user edits)."
    ),
    "education": "degree (0.45) + institution (0.25) + year/period (0.15) + education_section (0.15), capped 0.99.",
    "experience": "role_keyword (0.35) + org_separator (0.20) + date_range (0.25) + section (0.15) + bullets (0.04), capped 0.99.",
    "projects": "projects_section (0.40) + title_desc_separator (0.25) + extracted_tech (0.25) + action_verb (0.08), capped 0.99.",
    "certifications": "certs_section (0.45) + issuer_or_cert_keyword (0.35) + year (0.15), capped 0.99.",
    "contact": "exact pattern + label/NER signal (0.68–0.96).",
}


def _cap_auto(score: float) -> float:
    return round(max(0.0, min(0.99, score)), 2)


def score_skill_confidence(
    *,
    is_canonical: bool,
    is_ambiguous_short: bool,
    primary_section: str,
    distinct_sections_count: int,
    mention_count: int,
    has_context_clue: bool,
) -> tuple[float, dict[str, float]]:
    if is_ambiguous_short:
        base = 0.40
    elif is_canonical:
        base = 0.55
    else:
        base = 0.50

    section_bonus_map = {
        "skills": 0.25,
        "experience": 0.18,
        "projects": 0.18,
        "summary": 0.12,
        "education": 0.12,
        "certifications": 0.12,
    }
    section_bonus = section_bonus_map.get(primary_section, 0.08)

    if distinct_sections_count >= 2:
        repeat_bonus = 0.12
    elif mention_count >= 2:
        repeat_bonus = 0.06
    else:
        repeat_bonus = 0.0

    context_bonus = 0.08 if has_context_clue else 0.0
    penalty = (
        -0.15
        if is_ambiguous_short and primary_section not in {"skills", "experience", "projects"} and not has_context_clue
        else 0.0
    )

    total = _cap_auto(base + section_bonus + repeat_bonus + context_bonus + penalty)
    breakdown = {
        "base": base,
        "section": section_bonus,
        "repeat": repeat_bonus,
        "context": context_bonus,
        "penalty": penalty,
    }
    return total, breakdown


def score_education_confidence(
    *, has_degree: bool, has_institution: bool, has_period: bool, in_section: bool
) -> float:
    return _cap_auto(
        (0.45 if has_degree else 0.0)
        + (0.25 if has_institution else 0.0)
        + (0.15 if has_period else 0.0)
        + (0.15 if in_section else 0.0)
    )


def score_experience_confidence(
    *, has_role: bool, has_org: bool, has_period: bool, in_section: bool, has_highlights: bool
) -> float:
    return _cap_auto(
        (0.35 if has_role else 0.0)
        + (0.20 if has_org else 0.0)
        + (0.25 if has_period else 0.0)
        + (0.15 if in_section else 0.0)
        + (0.04 if has_highlights else 0.0)
    )


def score_project_confidence(
    *, in_section: bool, has_separator: bool, has_tech_skill: bool, has_action_verb: bool
) -> float:
    return _cap_auto(
        (0.40 if in_section else 0.0)
        + (0.25 if has_separator else 0.0)
        + (0.25 if has_tech_skill else 0.0)
        + (0.08 if has_action_verb else 0.0)
    )


def score_certification_confidence(
    *, in_section: bool, has_issuer_keyword: bool, has_year: bool
) -> float:
    return _cap_auto(
        (0.45 if in_section else 0.0)
        + (0.35 if has_issuer_keyword else 0.0)
        + (0.15 if has_year else 0.0)
    )
