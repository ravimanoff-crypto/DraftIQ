"""Orchestrates Phase 8 matching engine + Phase 9 roadmap/explainer and persists results to PostgreSQL."""

from __future__ import annotations

import re
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.embeddings import EmbeddingModelUnavailableError
from app.ai.job_nlp import extract_job_structured_data
from app.ai.learning_roadmap import generate_learning_roadmap
from app.ai.llm_explainer import LLMExplainerConfig, explain_match_and_roadmap
from app.ai.matcher import score_resume_job_match
from app.ai.matching_config import MatchingConfig
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.models.analysis import AnalysisResult, Recommendation
from app.models.job import JobDescription
from app.models.resume import Resume
from app.models.skill import Skill
from app.services.resume_service import run_nlp_extraction


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")[:100] or "custom-skill"


def _ensure_skill_id(db: Session, slug: str, name: str, category: str) -> UUID:
    norm = _slugify(slug or name)
    row = db.scalar(select(Skill).where(Skill.slug == norm))
    if row is None:
        row = Skill(
            slug=norm,
            name=name[:120],
            category=category[:64],
            aliases_json=[],
            is_sample_seed=False,
        )
        db.add(row)
        db.flush()
    return row.id


def run_and_persist_analysis(
    db: Session,
    *,
    user_id: UUID,
    resume: Resume,
    job: JobDescription,
    settings: Settings | None = None,
) -> AnalysisResult:
    cfg = settings or get_settings()
    if resume.status != "completed" or not resume.extracted_text:
        raise AppError(
            status_code=409,
            code="RESUME_NOT_READY",
            message="Resume extraction must complete before running a match.",
        )

    sections = dict(resume.sections_json or {})
    resume_nlp = sections.get("nlp_extraction")
    if not resume_nlp:
        resume_nlp = run_nlp_extraction(db, resume=resume)

    resume_input = {
        "text": resume.extracted_text,
        "technical_skills": resume_nlp.get("technical_skills", []),
        "soft_skills": resume_nlp.get("soft_skills", []),
        "experience_years": float(resume.experience_years) if resume.experience_years is not None else None,
        "experience": resume_nlp.get("experience", []),
        "education": resume_nlp.get("education", []),
        "projects": resume_nlp.get("projects", []),
    }

    job_parsed = job.parsed_json or extract_job_structured_data(
        title=job.title,
        company=job.company,
        raw_description=job.raw_description,
    )
    job_input = {
        "raw_description": job.raw_description,
        "mandatory_skills": job_parsed.get("mandatory_skills", []),
        "preferred_skills": job_parsed.get("preferred_skills", []),
        "experience": job_parsed.get("experience", {}),
        "education": job_parsed.get("education", []),
        "keywords": job_parsed.get("keywords", []),
    }

    match_cfg = MatchingConfig(
        embedding_model_name=cfg.embedding_model_name,
        allow_tfidf_only_fallback=cfg.allow_tfidf_only_fallback,
    )
    try:
        match_result = score_resume_job_match(resume_input, job_input, config=match_cfg)
    except EmbeddingModelUnavailableError as exc:
        raise AppError(
            status_code=503,
            code="MODEL_UNAVAILABLE",
            message=str(exc),
        ) from exc

    tech_ev = match_result["components"]["technical_skills"]["evidence"]
    missing_skills = tech_ev.get("missing_skills", [])
    related_matches = tech_ev.get("related_matches", [])
    roadmap = generate_learning_roadmap(missing_skills, related_matches=related_matches)

    llm_cfg = LLMExplainerConfig(
        enabled=cfg.llm_explanation_enabled,
        provider=cfg.llm_provider,
        api_key=cfg.llm_api_key,
        api_url=cfg.llm_api_url,
    )
    explanation = explain_match_and_roadmap(match_result, roadmap, config=llm_cfg)

    tech_score = match_result["components"]["technical_skills"]["score"] or 0.0
    sem_comp = match_result["components"]["semantic_similarity"]
    sem_ev = sem_comp.get("evidence") or {}
    tfidf_score = sem_ev.get("tfidf_score") or 0.0
    emb_score = sem_ev.get("embedding_score") or (sem_comp["score"] or 0.0)
    exp_score = match_result["components"]["experience"]["score"]

    row = AnalysisResult(
        user_id=user_id,
        resume_id=resume.id,
        job_description_id=job.id,
        overall_score=Decimal(f"{match_result['overall_score']:.2f}"),
        skill_coverage_score=Decimal(f"{tech_score:.2f}"),
        tfidf_score=Decimal(f"{tfidf_score:.2f}"),
        semantic_score=Decimal(f"{emb_score:.2f}"),
        experience_fit_score=Decimal(f"{exp_score:.2f}") if exp_score is not None else None,
        weights_json=match_result["weights"],
        explanation_json={
            "match": match_result,
            "roadmap": roadmap,
            "explanation": explanation,
            "resume_filename": resume.original_filename,
            "job_title": job.title,
            "job_company": job.company,
        },
        model_name=sem_ev.get("embedding_model") or cfg.embedding_model_name,
    )
    db.add(row)
    db.flush()

    for step in roadmap.get("roadmap_steps", []):
        skill_id = _ensure_skill_id(db, step["skill_slug"], step["skill_name"], step["category"])
        first_resource = step["resources"][0] if step["resources"] else None
        gap_status = "missing_required" if step["requirement_type"] == "mandatory" else "missing_preferred"
        db.add(
            Recommendation(
                user_id=user_id,
                analysis_result_id=row.id,
                skill_id=skill_id,
                gap_status=gap_status,
                priority_score=Decimal(f"{float(step['priority_score']):.2f}"),
                title=(first_resource["title"] if first_resource else f"Study {step['skill_name']}")[:200],
                provider=(first_resource["provider"] if first_resource else "DraftIQ Roadmap")[:120],
                url=first_resource["url"] if first_resource else None,
                resource_type=(first_resource["type"] if first_resource and first_resource["type"] in {"docs", "course", "project", "book", "tutorial"} else "docs"),
                difficulty=(first_resource["difficulty"] if first_resource and first_resource["difficulty"] in {"beginner", "intermediate", "advanced"} else "beginner"),
                estimated_hours=int(step["estimated_hours"]),
                rationale=step.get("practice_project"),
                is_sample_catalog=False,
            )
        )

    db.commit()
    db.refresh(row)
    return row


def format_analysis_markdown(row: AnalysisResult) -> str:
    payload = row.explanation_json or {}
    match = payload.get("match") or {}
    roadmap = payload.get("roadmap") or {}
    exp = payload.get("explanation") or {}
    lines = [
        f"# DraftIQ Analysis Report",
        f"- **Job:** {payload.get('job_title', 'Job')} ({payload.get('job_company') or 'Unspecified'})",
        f"- **Resume:** {payload.get('resume_filename', 'Resume')}",
        f"- **Overall Score:** {float(row.overall_score):.1f} / 100",
        f"- **Data Coverage:** {(match.get('data_coverage') or {}).get('percent', 100):.1f}%",
        "",
        "## Summary",
        exp.get("summary", ""),
        "",
        "## Component Breakdown",
    ]
    for name, comp in (match.get("components") or {}).items():
        status = f"{comp['score']:.1f}/100" if comp.get("available") else "Excluded (no data)"
        lines.append(
            f"- **{name}:** {status} (effective weight {comp.get('effective_weight', 0) * 100:.1f}%) — {comp.get('reason', '')}"
        )
    lines.extend(["", "## Prioritized Learning Roadmap"])
    for step in roadmap.get("roadmap_steps") or []:
        lines.append(
            f"{step['order']}. **{step['skill_name']}** ({step['requirement_type']}, ~{step['estimated_hours']}h) — {step['practice_project']}"
        )
    lines.extend(["", f"_{match.get('policy_notice', '')}_"])
    return "\n".join(lines)
