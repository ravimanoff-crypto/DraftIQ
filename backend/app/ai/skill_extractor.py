"""Standalone spaCy PhraseMatcher + rule-based skill extractor.

Guarantees NO naive substring matching:
- Uses spaCy token-level PhraseMatcher (attr="LOWER") with longest-span overlap suppression.
- Preserves C++, C#, F#, .NET, CI/CD, Node.js, React.js, Next.js via tokenizer special rules.
- Applies strict case + trailing-character + context guards for ambiguous short tokens (C, R, Go).
- Never logs resume text.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.ai.confidence import score_skill_confidence

TAXONOMY_PATH = Path(__file__).with_name("skill_taxonomy.json")

_STRONG_TECH_CONTEXT_RE = re.compile(
    r"\b(?:built|developed|using|with|written in|proficient|experienced|experience in|"
    r"languages?|stack|frameworks?|libraries|tools?|deployed|tested|backend|frontend|"
    r"database|data science|api|apis|pipeline|programming|coded)\b",
    re.IGNORECASE,
)

# Phrases where uppercase "Go" might appear as an English verb/title word rather than Golang.
_GO_VERB_BEFORE_RE = re.compile(r"\b(?:to|will|can|should|let|let's|must|on the|ready to|help)\s+$", re.IGNORECASE)
_GO_VERB_AFTER_RE = re.compile(r"^\s+(?:to|through|beyond|from|back|ahead|live|into|on|over|out|with\s+the\s+flow)\b", re.IGNORECASE)

_DELIMITED_LIST_CHAR_RE = re.compile(r"[,/|;•]")
_ALLOWED_SHORT_AFTER_CHARS = frozenset({"", " ", "\t", "\n", ",", ";", ")", "]", "/", "|", ":"})

# Extra symbol-aware patterns that tokenizers might split differently in prose.
_SPECIAL_SYMBOL_TOKENS = ("C++", "C++11", "C++14", "C++17", "C++20", "C#", "F#", ".NET", "CI/CD", "py.test", "Node.js", "React.js", "Next.js")


@dataclass(frozen=True)
class SkillEntry:
    slug: str
    name: str
    category: str
    kind: str  # "technical" | "soft"
    synonyms: tuple[str, ...]
    strict_case: bool = False
    ambiguous_short: bool = False
    forbidden_after: tuple[str, ...] = ()
    context_clues: tuple[str, ...] = ()


@lru_cache(maxsize=1)
def load_skill_taxonomy(path: str | None = None) -> tuple[str, list[SkillEntry]]:
    target = Path(path) if path else TAXONOMY_PATH
    payload = json.loads(target.read_text(encoding="utf-8"))
    entries: list[SkillEntry] = []
    for raw in payload["skills"]:
        entries.append(
            SkillEntry(
                slug=raw["slug"],
                name=raw["name"],
                category=raw["category"],
                kind=raw["kind"],
                synonyms=tuple(raw.get("synonyms", [])),
                strict_case=bool(raw.get("strict_case", False)),
                ambiguous_short=bool(raw.get("ambiguous_short", False)),
                forbidden_after=tuple(raw.get("forbidden_after", [])),
                context_clues=tuple(c.lower() for c in raw.get("context_clues", [])),
            )
        )
    return str(payload.get("version", "1.0.0")), entries


def _build_spacy_pipeline(model_name: str = "en_core_web_sm"):
    """Load installed spaCy model if available; otherwise use lightweight blank('en')."""
    import spacy
    from spacy.symbols import ORTH

    ner_model = "blank_en"
    try:
        nlp = spacy.load(model_name, disable=["lemmatizer"])
        ner_model = model_name
    except OSError:
        nlp = spacy.blank("en")

    # Ensure C++, C#, .NET, CI/CD, React.js, Node.js tokenize cleanly as single units.
    for token_text in _SPECIAL_SYMBOL_TOKENS:
        nlp.tokenizer.add_special_case(token_text, [{ORTH: token_text}])
        nlp.tokenizer.add_special_case(token_text.lower(), [{ORTH: token_text.lower()}])

    return nlp, ner_model


@lru_cache(maxsize=2)
def get_matcher_bundle(model_name: str = "en_core_web_sm"):
    from spacy.matcher import PhraseMatcher

    nlp, ner_model = _build_spacy_pipeline(model_name)
    version, entries = load_skill_taxonomy()
    entry_by_slug = {e.slug: e for e in entries}

    matcher = PhraseMatcher(nlp.vocab, attr="LOWER")
    canonical_lookup: dict[str, str] = {}

    for entry in entries:
        canonical_lookup[entry.slug] = entry.name.lower()
        terms = [entry.name, *entry.synonyms]
        patterns = [nlp.make_doc(term) for term in terms if term.strip()]
        matcher.add(entry.slug, patterns)

    return nlp, ner_model, matcher, entry_by_slug, canonical_lookup, version


def _evidence_window(text: str, start_char: int, end_char: int, radius: int = 45) -> str:
    line_start = text.rfind("\n", 0, start_char)
    line_end = text.find("\n", end_char)
    left = max(0 if line_start == -1 else line_start + 1, start_char - radius)
    right = min(len(text) if line_end == -1 else line_end, end_char + radius)
    return text[left:right].strip()


def _char_boundary_ok(
    text: str,
    start_char: int,
    end_char: int,
    entry: SkillEntry,
    matched_text: str = "",
) -> bool:
    before = text[start_char - 1] if start_char > 0 else ""
    after = text[end_char] if end_char < len(text) else ""

    # Block naive substring hits inside alphanumeric words (e.g. Java inside JavaScript).
    if before and (before.isalnum() or before == "_"):
        return False
    if after and (after.isalnum() or after == "_"):
        return False

    # Block forbidden trailing operator/punctuation characters (e.g. C inside C++ or C#, R inside R. Smith / R&D).
    if after in entry.forbidden_after:
        return False
    # Specifically prevent "C++" / "C#" / "R&D" even with one space before & or +
    lookahead = text[end_char : end_char + 3]
    if entry.slug == "c" and (lookahead.startswith(("+", "#")) or re.match(r"^\s*[+#]", lookahead)):
        return False
    if entry.slug == "r" and re.match(r"^\s*&", lookahead):
        return False
    if entry.slug == "java" and re.match(r"^script\b", text[end_char:], re.IGNORECASE):
        return False
    # Ignore github.com/<user> profile URLs in headers so they don't fabricate a "Git" skill.
    if entry.slug == "git" and matched_text.lower() == "github":
        if text[end_char : end_char + 4].lower() == ".com":
            return False

    # Prevent short ambiguous tokens attaching to dotted abbreviations (e.g. "C.E.O.", "R. Patel").
    if entry.ambiguous_short and (after == "." and (end_char + 1 == len(text) or text[end_char + 1].isspace())):
        return False
    if entry.ambiguous_short and before == ".":
        return False
    return True


def _passes_disambiguation(
    *,
    text: str,
    matched_text: str,
    start_char: int,
    end_char: int,
    entry: SkillEntry,
    section_name: str,
    full_text_lower: str,
) -> tuple[bool, bool]:
    """Return (accepted, has_context_clue)."""
    if not _char_boundary_ok(text, start_char, end_char, entry, matched_text=matched_text):
        return False, False

    evidence = _evidence_window(text, start_char, end_char, radius=55)
    has_strong_context = bool(_STRONG_TECH_CONTEXT_RE.search(evidence))
    has_clue = has_strong_context or any(clue in full_text_lower for clue in entry.context_clues)

    # Strict-case single-letter / short-word guard (C, R, Go).
    if entry.strict_case and matched_text.lower() == entry.name.lower():
        if matched_text != entry.name:
            return False, False

    if entry.slug == "go" and matched_text == "Go":
        before_ctx = text[max(0, start_char - 15) : start_char]
        after_ctx = text[end_char : end_char + 20]
        if _GO_VERB_BEFORE_RE.search(before_ctx) or _GO_VERB_AFTER_RE.search(after_ctx):
            return False, False
        in_list = bool(_DELIMITED_LIST_CHAR_RE.search(evidence))
        if section_name not in {"skills", "projects", "experience"} and not (in_list or has_clue):
            return False, False

    if entry.ambiguous_short and matched_text == entry.name:
        in_list = bool(_DELIMITED_LIST_CHAR_RE.search(evidence))
        # Reject single-letter C or R in unrelated prose with zero tech/list signal.
        if section_name not in {"skills"} and not (in_list or has_clue):
            return False, False
        # For "R" specifically, reject generic standalone sentence use unless in skills list or near data clues.
        if entry.slug == "r" and section_name not in {"skills"} and not any(
            clue in evidence.lower() for clue in entry.context_clues
        ):
            if not (in_list and re.search(r"(?:Python|SQL|SAS|SPSS|MATLAB|Scala|Julia)", evidence)):
                return False, False
        if entry.slug == "c" and section_name not in {"skills"}:
            if not (in_list or re.search(r"(?:C\+\+|C#|Rust|Python|Java|embedded|kernel|systems|compiler|pointer|POSIX|GCC|Linux)", evidence, re.IGNORECASE)):
                return False, False

    # Short 2-letter uppercase acronyms like JS, TS, ML, DL: reject lowercase English words.
    if len(matched_text) <= 2 and matched_text.isalpha() and entry.slug in {"javascript", "typescript", "machine-learning", "deep-learning", "postgresql"}:
        if matched_text != matched_text.upper() and section_name != "skills":
            return False, False

    # Check trailing character sanity for single-letter C / R matches.
    if entry.slug in {"c", "r"} and matched_text == entry.name:
        after = text[end_char] if end_char < len(text) else ""
        if after and after not in _ALLOWED_SHORT_AFTER_CHARS:
            return False, False

    return True, has_clue


def _suppress_overlapping_matches(candidates: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Greedy longest-span overlap suppression so C++ beats C, JavaScript beats Java, etc."""
    ordered = sorted(candidates, key=lambda c: (-(c["end_char"] - c["start_char"]), c["start_char"]))
    accepted: list[dict[str, Any]] = []
    for cand in ordered:
        overlaps = any(
            not (cand["end_char"] <= prev["start_char"] or cand["start_char"] >= prev["end_char"])
            for prev in accepted
        )
        if not overlaps:
            accepted.append(cand)
    return sorted(accepted, key=lambda c: c["start_char"])


def extract_skills_from_sections(
    sections: dict[str, Any],
    full_text: str,
    *,
    model_name: str = "en_core_web_sm",
    min_confidence: float = 0.45,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, str]]:
    """Extract deduplicated technical_skills and soft_skills with evidence & confidence breakdown."""
    nlp, ner_model, matcher, entry_by_slug, canonical_lookup, version = get_matcher_bundle(model_name)
    full_text_lower = full_text.lower()

    raw_candidates: list[dict[str, Any]] = []
    section_keys = ("summary", "skills", "experience", "projects", "education", "certifications", "header")

    for section_name in section_keys:
        section_text = str(sections.get(section_name, "") or "").strip()
        if not section_text:
            continue
        doc = nlp(section_text)
        matches = matcher(doc)

        section_candidates: list[dict[str, Any]] = []
        for match_id, start, end in matches:
            slug = nlp.vocab.strings[match_id]
            entry = entry_by_slug[slug]
            span = doc[start:end]
            matched_text = span.text
            accepted, has_clue = _passes_disambiguation(
                text=section_text,
                matched_text=matched_text,
                start_char=span.start_char,
                end_char=span.end_char,
                entry=entry,
                section_name=section_name,
                full_text_lower=full_text_lower,
            )
            if not accepted:
                continue

            is_canonical = matched_text.lower() == canonical_lookup[slug]
            section_candidates.append(
                {
                    "slug": slug,
                    "entry": entry,
                    "matched_term": matched_text,
                    "is_canonical": is_canonical,
                    "section": section_name,
                    "start_char": span.start_char,
                    "end_char": span.end_char,
                    "evidence": _evidence_window(section_text, span.start_char, span.end_char),
                    "has_clue": has_clue,
                }
            )
        raw_candidates.extend(_suppress_overlapping_matches(section_candidates))

    # Aggregate mentions by skill slug so repeated mentions across sections boost confidence.
    grouped: dict[str, list[dict[str, Any]]] = {}
    for cand in raw_candidates:
        grouped.setdefault(cand["slug"], []).append(cand)

    technical: list[dict[str, Any]] = []
    soft: list[dict[str, Any]] = []

    section_priority = {
        "skills": 0,
        "experience": 1,
        "projects": 2,
        "summary": 3,
        "education": 4,
        "certifications": 5,
        "header": 6,
    }

    for slug, hits in grouped.items():
        entry = hits[0]["entry"]
        distinct_sections = {h["section"] for h in hits}
        best_hit = sorted(hits, key=lambda h: section_priority.get(h["section"], 9))[0]
        is_canonical = any(h["is_canonical"] for h in hits)
        has_clue = any(h["has_clue"] for h in hits)

        confidence, breakdown = score_skill_confidence(
            is_canonical=is_canonical,
            is_ambiguous_short=entry.ambiguous_short,
            primary_section=best_hit["section"],
            distinct_sections_count=len(distinct_sections),
            mention_count=len(hits),
            has_context_clue=has_clue,
        )
        if confidence < min_confidence:
            continue

        item = {
            "slug": entry.slug,
            "name": entry.name,
            "category": entry.category,
            "kind": entry.kind,
            "matched_term": best_hit["matched_term"],
            "source": "spacy_phrasematcher",
            "section": best_hit["section"],
            "mentions": len(hits),
            "evidence": best_hit["evidence"],
            "confidence": confidence,
            "confidence_breakdown": breakdown,
        }
        if entry.kind == "soft":
            soft.append(item)
        else:
            technical.append(item)

    technical.sort(key=lambda x: (-x["confidence"], x["name"].lower()))
    soft.sort(key=lambda x: (-x["confidence"], x["name"].lower()))

    meta = {
        "engine": "spacy_phrasematcher",
        "ner_model": ner_model,
        "taxonomy_version": version,
    }
    return technical, soft, meta
