"""Pure, explainable hybrid resume-to-job matching engine (ZERO web, DB, or UI imports).

Default weights (configurable via MatchingConfig / MatchingWeights):
- Technical skills:     50% (mandatory 80%, preferred 20%; related skills earn partial
                             credit and are ALWAYS listed separately from exact matches)
- Semantic similarity:  20% (TF-IDF cosine 30% + sentence embeddings 70%)
- Experience:           15%
- Education:            10%
- Project relevance:     5%

Strict fairness & honesty guarantees:
- Components without sufficient data are EXCLUDED, remaining weights are rescaled to 1.0,
  and data_coverage explicitly reports what percentage of configured signals backed the score.
- Semantic similarity NEVER counts as proof that a candidate possesses a specific skill.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.ai.embeddings import (
    EmbedderProtocol,
    EmbeddingModelUnavailableError,
    cosine_similarity_score,
    get_embedding_model,
)
from app.ai.matching_config import MatchingConfig

RELATIONS_PATH = Path(__file__).with_name("skill_relations.json")

_POLICY_NOTICE = (
    "Semantic similarity measures overall text alignment only and is never counted as proof "
    "that a candidate possesses a specific skill."
)

_YEAR_RANGE_RE = re.compile(
    r"\b((?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:19|20)\d{2}|present|current)\b",
    re.IGNORECASE,
)
_WORD_RE = re.compile(r"\b[a-z][a-z0-9\-\+#\.]{1,}\b")
_FIELD_TERMS = (
    "computer science",
    "software engineering",
    "data science",
    "information technology",
    "computer engineering",
    "mathematics",
    "statistics",
    "electrical engineering",
    "machine learning",
    "artificial intelligence",
)


@lru_cache(maxsize=1)
def load_skill_relations(path: str | None = None) -> dict[str, list[dict[str, Any]]]:
    target = Path(path) if path else RELATIONS_PATH
    payload = json.loads(target.read_text(encoding="utf-8"))
    graph: dict[str, list[dict[str, Any]]] = {}
    for edge in payload.get("relations", []):
        a = edge["a"].lower()
        b = edge["b"].lower()
        credit = float(edge["credit"])
        reason = str(edge.get("reason", "Related skill."))
        graph.setdefault(a, []).append({"slug": b, "credit": credit, "reason": reason})
        graph.setdefault(b, []).append({"slug": a, "credit": credit, "reason": reason})
    return graph


def _normalize_skill_dict(items: list[dict[str, Any]] | None) -> dict[str, dict[str, Any]]:
    result: dict[str, dict[str, Any]] = {}
    for item in items or []:
        if isinstance(item, str):
            slug = item.strip().lower()
            if slug:
                result[slug] = {"slug": slug, "name": item.strip(), "evidence": None}
            continue
        slug = str(item.get("slug") or item.get("name") or "").strip().lower()
        if not slug:
            continue
        result[slug] = {
            "slug": slug,
            "name": str(item.get("name") or slug),
            "evidence": item.get("evidence"),
        }
    return result


def _score_skill_bucket(
    *,
    required_map: dict[str, dict[str, Any]],
    candidate_map: dict[str, dict[str, Any]],
    relations: dict[str, list[dict[str, Any]]],
    bucket_label: str,
    related_credit_scale: float,
) -> tuple[float, list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    exact_matches: list[dict[str, Any]] = []
    related_matches: list[dict[str, Any]] = []
    missing_skills: list[dict[str, Any]] = []

    if not required_map:
        return 0.0, exact_matches, related_matches, missing_skills

    total_credit = 0.0
    for slug, jd_skill in sorted(required_map.items()):
        if slug in candidate_map:
            cand = candidate_map[slug]
            total_credit += 1.0
            exact_matches.append(
                {
                    "skill": jd_skill["name"],
                    "slug": slug,
                    "requirement_type": bucket_label,
                    "credit": 1.0,
                    "evidence": cand.get("evidence") or f"Matched candidate skill '{cand['name']}'.",
                    "reason": f"Exact taxonomy match for {bucket_label} skill '{jd_skill['name']}'.",
                }
            )
            continue

        # Check curated related skills (NEVER promoted to exact match!).
        best_rel = None
        for edge in relations.get(slug, []):
            if edge["slug"] in candidate_map:
                scaled = round(min(0.90, max(0.0, edge["credit"] * related_credit_scale)), 2)
                if best_rel is None or scaled > best_rel["credit"]:
                    cand = candidate_map[edge["slug"]]
                    best_rel = {
                        "skill": jd_skill["name"],
                        "slug": slug,
                        "related_candidate_skill": cand["name"],
                        "related_candidate_slug": edge["slug"],
                        "requirement_type": bucket_label,
                        "credit": scaled,
                        "evidence": cand.get("evidence") or f"Candidate lists related skill '{cand['name']}'.",
                        "reason": (
                            f"Partial credit ({scaled:.2f}) via related skill '{cand['name']}' "
                            f"(NOT an exact match for '{jd_skill['name']}'). {edge['reason']}"
                        ),
                    }

        if best_rel is not None and best_rel["credit"] > 0:
            total_credit += best_rel["credit"]
            related_matches.append(best_rel)
        else:
            missing_skills.append(
                {
                    "skill": jd_skill["name"],
                    "slug": slug,
                    "requirement_type": bucket_label,
                    "credit": 0.0,
                    "evidence": jd_skill.get("evidence") or f"Listed as {bucket_label} in job description.",
                    "reason": f"No exact or curated related skill found for {bucket_label} skill '{jd_skill['name']}'.",
                }
            )

    score = round((total_credit / len(required_map)) * 100.0, 2)
    return score, exact_matches, related_matches, missing_skills


def _score_technical_skills(
    resume_data: dict[str, Any],
    job_data: dict[str, Any],
    config: MatchingConfig,
) -> dict[str, Any]:
    mand_map = _normalize_skill_dict(job_data.get("mandatory_skills"))
    pref_map = _normalize_skill_dict(job_data.get("preferred_skills"))
    # Avoid double-counting if caller supplies overlapping lists.
    for slug in list(pref_map.keys()):
        if slug in mand_map:
            del pref_map[slug]

    if not mand_map and not pref_map:
        return {
            "available": False,
            "score": None,
            "reason": "Job description lists no technical skills to evaluate.",
            "evidence": {},
        }

    cand_map = _normalize_skill_dict(resume_data.get("technical_skills"))
    relations = load_skill_relations()
    scale = config.related_skill_credit / 0.50

    mand_score, m_exact, m_rel, m_miss = _score_skill_bucket(
        required_map=mand_map,
        candidate_map=cand_map,
        relations=relations,
        bucket_label="mandatory",
        related_credit_scale=scale,
    )
    pref_score, p_exact, p_rel, p_miss = _score_skill_bucket(
        required_map=pref_map,
        candidate_map=cand_map,
        relations=relations,
        bucket_label="preferred",
        related_credit_scale=scale,
    )

    if mand_map and pref_map:
        m_w = config.mandatory_skill_share / (config.mandatory_skill_share + config.preferred_skill_share)
        p_w = 1.0 - m_w
        score = round(mand_score * m_w + pref_score * p_w, 2)
        sub_note = f"mandatory {mand_score:.1f}/100 ({m_w * 100:.0f}%), preferred {pref_score:.1f}/100 ({p_w * 100:.0f}%)"
    elif mand_map:
        m_w, p_w = 1.0, 0.0
        score = mand_score
        sub_note = f"mandatory only (rescaled to 100%): {mand_score:.1f}/100"
    else:
        m_w, p_w = 0.0, 1.0
        score = pref_score
        sub_note = f"preferred only (rescaled to 100%): {pref_score:.1f}/100"

    exact_all = m_exact + p_exact
    related_all = m_rel + p_rel
    missing_all = m_miss + p_miss

    reason = (
        f"Evaluated {len(mand_map)} mandatory and {len(pref_map)} preferred skill(s): "
        f"{len(exact_all)} exact match(es), {len(related_all)} related partial-credit match(es) "
        f"(kept separate from exact matches), {len(missing_all)} missing. Sub-scores: {sub_note}."
    )
    return {
        "available": True,
        "score": round(max(0.0, min(100.0, score)), 2),
        "reason": reason,
        "evidence": {
            "sub_scores": {
                "mandatory": {"score": mand_score if mand_map else None, "share": round(m_w, 2)},
                "preferred": {"score": pref_score if pref_map else None, "share": round(p_w, 2)},
            },
            "exact_matches": exact_all,
            "related_matches": related_all,
            "missing_skills": missing_all,
        },
    }


def _compute_tfidf_cosine(resume_text: str, job_text: str) -> tuple[float, list[str]]:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1)
    matrix = vectorizer.fit_transform([resume_text, job_text])
    sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    sim_score = round(max(0.0, min(1.0, sim)) * 100.0, 2)

    feature_names = vectorizer.get_feature_names_out()
    r_vec = matrix[0].toarray()[0]
    j_vec = matrix[1].toarray()[0]
    products = [
        (float(r_vec[i] * j_vec[i]), str(feature_names[i]))
        for i in range(len(feature_names))
        if r_vec[i] > 0 and j_vec[i] > 0
    ]
    products.sort(key=lambda kv: (-kv[0], kv[1]))
    top_terms = [term for _val, term in products[:10]]
    return sim_score, top_terms


def _score_semantic_similarity(
    resume_data: dict[str, Any],
    job_data: dict[str, Any],
    config: MatchingConfig,
    embedder: EmbedderProtocol | None,
) -> dict[str, Any]:
    resume_text = str(resume_data.get("text") or "").strip()
    job_text = str(job_data.get("raw_description") or "").strip()
    if len(resume_text) < 20 or len(job_text) < 20:
        return {
            "available": False,
            "score": None,
            "reason": "Insufficient resume or job description text for semantic similarity.",
            "evidence": {"policy_note": _POLICY_NOTICE},
        }

    tfidf_score, top_terms = _compute_tfidf_cosine(resume_text, job_text)

    emb_score: float | None = None
    model_used: str | None = None
    emb_status = "ok"
    try:
        active_embedder = embedder or get_embedding_model(config.embedding_model_name)
        vectors = active_embedder.encode([resume_text, job_text])
        emb_score = cosine_similarity_score(vectors[0], vectors[1])
        model_used = getattr(active_embedder, "model_name", config.embedding_model_name)
    except EmbeddingModelUnavailableError as exc:
        if not config.allow_tfidf_only_fallback:
            raise
        emb_status = f"unavailable ({exc})"

    if emb_score is not None:
        t_share = config.tfidf_share / (config.tfidf_share + config.embedding_share)
        e_share = 1.0 - t_share
        blended = round(tfidf_score * t_share + emb_score * e_share, 2)
        reason = (
            f"Blended TF-IDF cosine ({tfidf_score:.1f}/100 at {t_share * 100:.0f}%) with "
            f"embedding cosine ({emb_score:.1f}/100 at {e_share * 100:.0f}%). "
            "Never counted as proof of any specific skill."
        )
    else:
        t_share, e_share = 1.0, 0.0
        blended = tfidf_score
        reason = (
            f"Embedding model unavailable; rescaled semantic component to TF-IDF only "
            f"({tfidf_score:.1f}/100). Never counted as proof of any specific skill."
        )

    return {
        "available": True,
        "score": round(max(0.0, min(100.0, blended)), 2),
        "reason": reason,
        "evidence": {
            "tfidf_score": tfidf_score,
            "tfidf_share": round(t_share, 2),
            "embedding_score": emb_score,
            "embedding_share": round(e_share, 2),
            "embedding_model": model_used,
            "embedding_status": emb_status,
            "top_overlapping_terms": top_terms,
            "policy_note": _POLICY_NOTICE,
        },
    }


def _infer_candidate_years(resume_data: dict[str, Any], current_year: int = 2026) -> tuple[float | None, str]:
    explicit = resume_data.get("experience_years")
    if explicit is not None:
        return float(explicit), f"Resume reports {float(explicit):.1f} years of experience."

    spans: list[tuple[int, int]] = []
    for entry in resume_data.get("experience") or []:
        period = str(entry.get("period") or entry.get("evidence") or "")
        match = _YEAR_RANGE_RE.search(period)
        if not match:
            continue
        start = int(match.group(1))
        end_raw = match.group(2).lower()
        end = current_year if end_raw in {"present", "current"} else int(end_raw)
        if 1970 <= start <= end <= current_year + 1:
            spans.append((start, end))

    if not spans:
        return None, ""
    # Merge overlapping intervals to avoid double-counting parallel roles.
    spans.sort()
    merged = [spans[0]]
    for s, e in spans[1:]:
        ps, pe = merged[-1]
        if s <= pe:
            merged[-1] = (ps, max(pe, e))
        else:
            merged.append((s, e))
    total = float(sum(max(1, e - s) for s, e in merged))
    return total, f"Inferred {total:.1f} years from merged resume experience date ranges."


def _score_experience(resume_data: dict[str, Any], job_data: dict[str, Any]) -> dict[str, Any]:
    jd_exp = job_data.get("experience") or {}
    min_years = jd_exp.get("min_years") if isinstance(jd_exp, dict) else None
    if min_years is None:
        return {
            "available": False,
            "score": None,
            "reason": "Job description specifies no numeric years-of-experience requirement.",
            "evidence": {},
        }

    cand_years, cand_note = _infer_candidate_years(resume_data)
    if cand_years is None:
        return {
            "available": False,
            "score": None,
            "reason": "Resume contains no extractable years of experience to compare.",
            "evidence": {"required_min_years": min_years},
        }

    req = float(min_years)
    if req <= 0 or cand_years >= req:
        score = 100.0
        reason = f"{cand_note} Meets or exceeds the {req:.0f}+ year requirement."
    else:
        score = round((cand_years / req) * 100.0, 2)
        reason = f"{cand_note} Covers {score:.1f}% of the {req:.0f}-year requirement."

    return {
        "available": True,
        "score": max(0.0, min(100.0, score)),
        "reason": reason,
        "evidence": {
            "candidate_years": cand_years,
            "required_min_years": req,
            "required_max_years": jd_exp.get("max_years") if isinstance(jd_exp, dict) else None,
        },
    }


def _degree_rank(text: str) -> tuple[int, str]:
    low = text.lower()
    if re.search(r"\bph\.?\s?d|doctorate", low):
        return 4, "PhD"
    if re.search(r"\b(?:m\.?\s?s\.?|m\.?\s?tech\.?|m\.?\s?a\.?|mba|master)", low):
        return 3, "Master's"
    if re.search(r"\b(?:b\.?\s?s\.?|b\.?\s?tech\.?|b\.?\s?e\.?|b\.?\s?a\.?|bachelor)", low):
        return 2, "Bachelor's"
    if re.search(r"\b(?:associate|diploma)", low):
        return 1, "Associate/Diploma"
    return 0, "Unspecified"


def _extract_fields(text: str) -> set[str]:
    low = text.lower()
    return {f for f in _FIELD_TERMS if f in low}


def _score_education(resume_data: dict[str, Any], job_data: dict[str, Any]) -> dict[str, Any]:
    jd_edu = job_data.get("education") or []
    if not jd_edu:
        return {
            "available": False,
            "score": None,
            "reason": "Job description specifies no education requirement.",
            "evidence": {},
        }

    cand_edu = resume_data.get("education") or []
    if not cand_edu:
        return {
            "available": False,
            "score": None,
            "reason": "Resume contains no extracted education entries to evaluate.",
            "evidence": {"job_requirements": jd_edu},
        }

    jd_text = " ".join(e.get("requirement", str(e)) if isinstance(e, dict) else str(e) for e in jd_edu)
    cand_text = " ".join(
        f"{e.get('degree', '')} {e.get('field', '')}" if isinstance(e, dict) else str(e)
        for e in cand_edu
    )
    req_rank, req_label = _degree_rank(jd_text)
    cand_rank, cand_label = _degree_rank(cand_text)

    allows_equivalent = "equivalent" in jd_text.lower()
    cand_years, _ = _infer_candidate_years(resume_data)

    if req_rank == 0:
        base = 80.0
    elif cand_rank >= req_rank:
        base = 85.0
    elif allows_equivalent and (cand_years or 0) >= 2:
        base = 80.0
    else:
        base = round((cand_rank / req_rank) * 70.0, 2)

    jd_fields = _extract_fields(jd_text)
    cand_fields = _extract_fields(cand_text)
    field_bonus = 15.0 if (not jd_fields or bool(jd_fields & cand_fields)) else 0.0
    score = round(min(100.0, base + field_bonus), 2)

    reason = (
        f"Candidate degree ({cand_label}) compared against required ({req_label}). "
        + (
            f"Matching field(s): {', '.join(sorted(jd_fields & cand_fields))}."
            if (jd_fields & cand_fields)
            else ("Equivalent experience clause satisfied." if allows_equivalent and cand_rank < req_rank and (cand_years or 0) >= 2 else "No exact field-of-study overlap detected.")
        )
    )
    return {
        "available": True,
        "score": score,
        "reason": reason,
        "evidence": {
            "candidate_degree": cand_label,
            "required_degree": req_label,
            "matched_fields": sorted(jd_fields & cand_fields),
            "allows_equivalent_experience": allows_equivalent,
        },
    }


def _score_project_relevance(resume_data: dict[str, Any], job_data: dict[str, Any]) -> dict[str, Any]:
    projects = resume_data.get("projects") or []
    if not projects:
        return {
            "available": False,
            "score": None,
            "reason": "Resume lists no extracted projects to evaluate.",
            "evidence": {},
        }

    mand = _normalize_skill_dict(job_data.get("mandatory_skills"))
    pref = _normalize_skill_dict(job_data.get("preferred_skills"))
    target_skills = {**pref, **mand}
    target_keywords = {str(k).lower() for k in (job_data.get("keywords") or []) if str(k).strip()}

    if not target_skills and not target_keywords:
        return {
            "available": False,
            "score": None,
            "reason": "Job description provides no target skills or keywords for project relevance.",
            "evidence": {},
        }

    best_score = 0.0
    evaluated: list[dict[str, Any]] = []
    for proj in projects:
        name = str(proj.get("name") or "Project")
        desc = str(proj.get("description") or proj.get("detail") or "")
        tech_list = [str(t).lower() for t in (proj.get("technologies") or [])]
        blob = f"{name} {desc} {' '.join(tech_list)}".lower()
        words = set(_WORD_RE.findall(blob))

        matched_skills = [
            s["name"]
            for slug, s in target_skills.items()
            if s["name"].lower() in tech_list
            or slug in tech_list
            or (
                re.search(
                    rf"(?<![A-Za-z0-9_]){re.escape(s['name'].lower())}"
                    + (r"(?!script)" if slug == "java" else "")
                    + r"(?![A-Za-z0-9_+#])",
                    blob,
                )
                and not (slug == "c" and re.search(r"(?<![A-Za-z0-9_])c\s*[+#\-]", blob))
                and not (slug == "r" and re.search(r"(?<![A-Za-z0-9_])r\s*[.&]", blob))
            )
        ]
        matched_kw = sorted(words & target_keywords)

        skill_part = (len(matched_skills) / max(1, min(len(target_skills), 4))) * 75.0 if target_skills else 0.0
        kw_part = (len(matched_kw) / max(1, min(len(target_keywords), 5))) * 25.0 if target_keywords else 0.0
        p_score = round(min(100.0, skill_part + kw_part), 2)
        best_score = max(best_score, p_score)
        evaluated.append(
            {
                "name": name,
                "score": p_score,
                "matched_skills": matched_skills,
                "matched_keywords": matched_kw[:6],
                "evidence": proj.get("evidence") or desc[:160],
            }
        )

    evaluated.sort(key=lambda x: -x["score"])
    reason = (
        f"Evaluated {len(projects)} project(s); best match is '{evaluated[0]['name']}' "
        f"at {best_score:.1f}/100 based on overlapping target skills and keywords."
    )
    return {
        "available": True,
        "score": best_score,
        "reason": reason,
        "evidence": {"projects": evaluated},
    }


def score_resume_job_match(
    resume_data: dict[str, Any],
    job_data: dict[str, Any],
    *,
    config: MatchingConfig | None = None,
    embedder: EmbedderProtocol | None = None,
) -> dict[str, Any]:
    """Compute a transparent, configurable 0-100 match score with excluded-component rescaling."""
    cfg = config or MatchingConfig()
    configured_weights = cfg.weights.as_dict()
    total_configured = sum(configured_weights.values())

    raw_components = {
        "technical_skills": _score_technical_skills(resume_data, job_data, cfg),
        "semantic_similarity": _score_semantic_similarity(resume_data, job_data, cfg, embedder),
        "experience": _score_experience(resume_data, job_data),
        "education": _score_education(resume_data, job_data),
        "project_relevance": _score_project_relevance(resume_data, job_data),
    }

    available_keys = [k for k, comp in raw_components.items() if comp["available"]]
    excluded_keys = [k for k, comp in raw_components.items() if not comp["available"]]
    available_weight_sum = sum(configured_weights[k] for k in available_keys)

    effective_weights: dict[str, float] = {}
    components_out: dict[str, dict[str, Any]] = {}
    overall = 0.0

    for key, comp in raw_components.items():
        cfg_w = configured_weights[key]
        if comp["available"] and available_weight_sum > 0:
            eff_w = cfg_w / available_weight_sum
            contribution = round(float(comp["score"]) * eff_w, 2)
            overall += float(comp["score"]) * eff_w
        else:
            eff_w = 0.0
            contribution = 0.0

        effective_weights[key] = round(eff_w, 4)
        components_out[key] = {
            "available": comp["available"],
            "score": comp["score"],
            "configured_weight": round(cfg_w, 4),
            "effective_weight": round(eff_w, 4),
            "weighted_contribution": contribution,
            "reason": comp["reason"],
            "evidence": comp["evidence"],
        }

    coverage_pct = round((available_weight_sum / total_configured) * 100.0, 1) if total_configured else 0.0
    coverage_note = (
        f"Score is based on {coverage_pct:.1f}% of configured signal weight "
        f"({len(available_keys)} of {len(raw_components)} components available"
        + (f"; excluded: {', '.join(excluded_keys)}" if excluded_keys else "")
        + ")."
    )

    return {
        "overall_score": round(max(0.0, min(100.0, overall)), 2),
        "data_coverage": {
            "percent": coverage_pct,
            "available_weight": round(available_weight_sum, 4),
            "total_weight": round(total_configured, 4),
            "available_components": available_keys,
            "excluded_components": excluded_keys,
            "note": coverage_note,
        },
        "weights": {
            "configured": {k: round(v, 4) for k, v in configured_weights.items()},
            "effective": effective_weights,
        },
        "components": components_out,
        "policy_notice": _POLICY_NOTICE,
    }
