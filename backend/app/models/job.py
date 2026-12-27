"""JobDescription and JobSkill ORM models."""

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
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class JobDescription(Base):
    __tablename__ = "job_descriptions"
    __table_args__ = (
        CheckConstraint(
            "experience_level IS NULL OR experience_level IN ('entry', 'mid', 'senior', 'lead')",
            name="ck_job_descriptions_experience_level",
        ),
        CheckConstraint(
            "is_sample = true OR owner_user_id IS NOT NULL",
            name="ck_job_descriptions_owner_or_sample",
        ),
        Index("ix_job_descriptions_owner_created", "owner_user_id", "created_at"),
        Index("ix_job_descriptions_is_sample", "is_sample"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    company: Mapped[str | None] = mapped_column(String(160), nullable=True)
    location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    raw_description: Mapped[str] = mapped_column(Text, nullable=False)
    experience_level: Mapped[str | None] = mapped_column(String(24), nullable=True)
    # Persisted reviewed NLP extraction (mandatory/preferred summary, education, responsibilities, certs, keywords)
    parsed_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    is_sample: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        onupdate=_utcnow,
        server_default=func.now(),
    )

    skills: Mapped[list["JobSkill"]] = relationship(
        back_populates="job_description", cascade="all, delete-orphan"
    )


class JobSkill(Base):
    __tablename__ = "job_skills"
    __table_args__ = (
        UniqueConstraint("job_description_id", "skill_id", name="uq_job_skills_pair"),
        CheckConstraint(
            "requirement_type IN ('required', 'preferred')",
            name="ck_job_skills_requirement_type",
        ),
        CheckConstraint("weight > 0", name="ck_job_skills_weight_positive"),
        Index("ix_job_skills_skill_id", "skill_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_description_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False
    )
    skill_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("skills.id", ondelete="RESTRICT"), nullable=False
    )
    requirement_type: Mapped[str] = mapped_column(String(24), nullable=False, default="required")
    weight: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False, default=Decimal("1.00"))

    job_description: Mapped["JobDescription"] = relationship(back_populates="skills")
