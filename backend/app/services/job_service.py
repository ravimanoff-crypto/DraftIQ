"""Job description parsing, skill synchronization, and persistence service."""

from __future__ import annotations

import re
from decimal import Decimal
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.ai.job_nlp import extract_job_structured_data
from app.models.job import JobDescription, JobSkill
from app.models.skill import Skill


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug[:100] or "custom-skill"


def sync_job_skills(
    db: Session,
    job_id: UUID,
    mandatory_skills: list[dict],
    preferred_skills: list[dict],
) -> None:
    """Sync mandatory ('required', weight 1.0) and preferred ('preferred', weight 0.6) into job_skills."""
    db.execute(delete(JobSkill).where(JobSkill.job_description_id == job_id))
    seen_slugs: set[str] = set()

    for skill_list, req_type, weight in (
        (mandatory_skills, "required", Decimal("1.00")),
        (preferred_skills, "preferred", Decimal("0.60")),
    ):
        for item in skill_list:
            raw_slug = item.get("slug") or item.get("name", "")
            slug = _slugify(raw_slug)
            if slug in seen_slugs:
                continue
            seen_slugs.add(slug)

            skill_row = db.scalar(select(Skill).where(Skill.slug == slug))
            if skill_row is None:
                skill_row = Skill(
                    slug=slug,
                    name=str(item.get("name", slug))[:120],
                    category=str(item.get("category", "other"))[:64],
                    aliases_json=[],
                    is_sample_seed=False,
                )
                db.add(skill_row)
                db.flush()

            db.add(
                JobSkill(
                    job_description_id=job_id,
                    skill_id=skill_row.id,
                    requirement_type=req_type,
                    weight=weight,
                )
            )


def create_job_with_extraction(
    db: Session,
    *,
    owner_user_id: UUID,
    title: str,
    company: str | None,
    location: str | None,
    raw_description: str,
    experience_level: str | None,
    reviewed: dict | None = None,
) -> JobDescription:
    extracted = extract_job_structured_data(
        title=title,
        company=company,
        raw_description=raw_description,
    )
    if reviewed:
        for key in (
            "mandatory_skills",
            "preferred_skills",
            "education",
            "experience",
            "responsibilities",
            "certifications",
            "keywords",
        ):
            if reviewed.get(key) is not None:
                extracted[key] = reviewed[key]
        extracted["meta"] = {**extracted.get("meta", {}), "user_reviewed": True}

    level = experience_level or (extracted.get("experience") or {}).get("level_hint")
    if level not in {"entry", "mid", "senior", "lead"}:
        level = None

    row = JobDescription(
        owner_user_id=owner_user_id,
        title=title.strip(),
        company=company.strip() if company else None,
        location=location.strip() if location else None,
        raw_description=raw_description,
        experience_level=level,
        parsed_json=extracted,
        is_sample=False,
    )
    db.add(row)
    db.flush()

    sync_job_skills(
        db,
        row.id,
        extracted.get("mandatory_skills", []),
        extracted.get("preferred_skills", []),
    )
    db.commit()
    db.refresh(row)
    return row
