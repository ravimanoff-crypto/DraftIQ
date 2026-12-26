"""AnalysisResult and Recommendation ORM models."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AnalysisResult(Base):
    __tablename__ = "analysis_results"
    __table_args__ = (
        CheckConstraint("overall_score >= 0 AND overall_score <= 100", name="ck_ar_overall_score"),
        CheckConstraint(
            "skill_coverage_score >= 0 AND skill_coverage_score <= 100",
            name="ck_ar_skill_coverage_score",
        ),
        CheckConstraint("tfidf_score >= 0 AND tfidf_score <= 100", name="ck_ar_tfidf_score"),
        CheckConstraint("semantic_score >= 0 AND semantic_score <= 100", name="ck_ar_semantic_score"),
        CheckConstraint(
            "experience_fit_score IS NULL OR (experience_fit_score >= 0 AND experience_fit_score <= 100)",
            name="ck_ar_experience_fit_score",
        ),
        Index("ix_analysis_results_user_created", "user_id", "created_at"),
        Index("ix_analysis_results_resume_job", "resume_id", "job_description_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    resume_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False
    )
    job_description_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False
    )
    overall_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    skill_coverage_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    tfidf_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    semantic_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    experience_fit_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
    weights_json: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}")
    explanation_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    model_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, server_default=func.now()
    )


class Recommendation(Base):
    __tablename__ = "recommendations"
    __table_args__ = (
        CheckConstraint(
            "gap_status IN ('missing_required', 'missing_preferred', 'catalog')",
            name="ck_recommendations_gap_status",
        ),
        CheckConstraint(
            "priority_score >= 0 AND priority_score <= 100",
            name="ck_recommendations_priority_score",
        ),
        CheckConstraint(
            "resource_type IN ('docs', 'course', 'project', 'book', 'tutorial')",
            name="ck_recommendations_resource_type",
        ),
        CheckConstraint(
            "difficulty IN ('beginner', 'intermediate', 'advanced')",
            name="ck_recommendations_difficulty",
        ),
        CheckConstraint(
            "estimated_hours IS NULL OR estimated_hours > 0",
            name="ck_recommendations_estimated_hours",
        ),
        CheckConstraint(
            "is_sample_catalog = true OR user_id IS NOT NULL",
            name="ck_recommendations_owner_or_catalog",
        ),
        Index("ix_recommendations_user_priority", "user_id", "priority_score"),
        Index("ix_recommendations_analysis_id", "analysis_result_id"),
        Index("ix_recommendations_skill_difficulty", "skill_id", "difficulty"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    analysis_result_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("analysis_results.id", ondelete="CASCADE"), nullable=True
    )
    skill_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False
    )
    gap_status: Mapped[str] = mapped_column(String(32), nullable=False, default="catalog")
    priority_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    provider: Mapped[str] = mapped_column(String(120), nullable=False)
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    resource_type: Mapped[str] = mapped_column(String(24), nullable=False, default="docs")
    difficulty: Mapped[str] = mapped_column(String(24), nullable=False, default="beginner")
    estimated_hours: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_sample_catalog: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, server_default=func.now()
    )
