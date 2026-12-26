"""Initial DraftIQ schema (9 core tables + refresh_sessions).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-26
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. users
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("role", sa.String(16), nullable=False, server_default="user"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("preferred_theme", sa.String(16), nullable=False, server_default="light"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("email", name="uq_users_email"),
        sa.CheckConstraint("role IN ('user', 'admin')", name="ck_users_role"),
        sa.CheckConstraint("preferred_theme IN ('light', 'dark')", name="ck_users_preferred_theme"),
    )
    op.create_index("ix_users_email_lower", "users", [sa.text("lower(email)")], unique=True)

    # 2. refresh_sessions (hashed rotating refresh tokens + reuse detection family)
    op.create_table(
        "refresh_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "replaced_by_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("refresh_sessions.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("token_hash", name="uq_refresh_sessions_token_hash"),
    )
    op.create_index("ix_refresh_sessions_user_expires", "refresh_sessions", ["user_id", "expires_at"])
    op.create_index("ix_refresh_sessions_family_id", "refresh_sessions", ["family_id"])

    # 3. skills
    op.create_table(
        "skills",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("aliases_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("is_sample_seed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("slug", name="uq_skills_slug"),
    )
    op.create_index("ix_skills_category", "skills", ["category"])

    # 4. resumes
    op.create_table(
        "resumes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("storage_key", sa.String(255), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("sha256_hash", sa.String(64), nullable=True),
        sa.Column("mime_type", sa.String(100), nullable=False, server_default="application/pdf"),
        sa.Column("status", sa.String(32), nullable=False, server_default="uploaded"),
        sa.Column("extraction_method", sa.String(32), nullable=True),
        sa.Column("page_count", sa.Integer(), nullable=True),
        sa.Column("extracted_text", sa.Text(), nullable=True),
        sa.Column("sections_json", postgresql.JSONB(), nullable=True),
        sa.Column("experience_years", sa.Numeric(4, 1), nullable=True),
        sa.Column("error_code", sa.String(64), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("storage_key", name="uq_resumes_storage_key"),
        sa.CheckConstraint("file_size_bytes >= 0", name="ck_resumes_file_size_non_negative"),
        sa.CheckConstraint(
            "status IN ('uploaded', 'processing', 'completed', 'needs_ocr', 'failed')",
            name="ck_resumes_status",
        ),
        sa.CheckConstraint(
            "extraction_method IS NULL OR extraction_method IN ('pymupdf', 'tesseract_ocr', 'hybrid')",
            name="ck_resumes_extraction_method",
        ),
    )
    op.create_index("ix_resumes_user_created", "resumes", ["user_id", "created_at"])
    op.create_index("ix_resumes_user_status", "resumes", ["user_id", "status"])

    # 5. resume_skills
    op.create_table(
        "resume_skills",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "resume_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("resumes.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "skill_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("skills.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("source", sa.String(32), nullable=False, server_default="taxonomy_match"),
        sa.Column("confidence", sa.Numeric(4, 3), nullable=False, server_default="1.000"),
        sa.Column("evidence_snippet", sa.String(240), nullable=True),
        sa.UniqueConstraint("resume_id", "skill_id", name="uq_resume_skills_pair"),
        sa.CheckConstraint(
            "source IN ('taxonomy_match', 'spacy_ner', 'manual_edit')",
            name="ck_resume_skills_source",
        ),
        sa.CheckConstraint(
            "confidence >= 0 AND confidence <= 1",
            name="ck_resume_skills_confidence_range",
        ),
    )
    op.create_index("ix_resume_skills_skill_id", "resume_skills", ["skill_id"])

    # 6. job_descriptions
    op.create_table(
        "job_descriptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "owner_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("company", sa.String(160), nullable=True),
        sa.Column("location", sa.String(160), nullable=True),
        sa.Column("raw_description", sa.Text(), nullable=False),
        sa.Column("experience_level", sa.String(24), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "experience_level IS NULL OR experience_level IN ('entry', 'mid', 'senior', 'lead')",
            name="ck_job_descriptions_experience_level",
        ),
        sa.CheckConstraint(
            "is_sample = true OR owner_user_id IS NOT NULL",
            name="ck_job_descriptions_owner_or_sample",
        ),
    )
    op.create_index(
        "ix_job_descriptions_owner_created", "job_descriptions", ["owner_user_id", "created_at"]
    )
    op.create_index("ix_job_descriptions_is_sample", "job_descriptions", ["is_sample"])

    # 7. job_skills
    op.create_table(
        "job_skills",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "job_description_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("job_descriptions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "skill_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("skills.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("requirement_type", sa.String(24), nullable=False, server_default="required"),
        sa.Column("weight", sa.Numeric(4, 2), nullable=False, server_default="1.00"),
        sa.UniqueConstraint("job_description_id", "skill_id", name="uq_job_skills_pair"),
        sa.CheckConstraint(
            "requirement_type IN ('required', 'preferred')",
            name="ck_job_skills_requirement_type",
        ),
        sa.CheckConstraint("weight > 0", name="ck_job_skills_weight_positive"),
    )
    op.create_index("ix_job_skills_skill_id", "job_skills", ["skill_id"])

    # 8. analysis_results
    op.create_table(
        "analysis_results",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "resume_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("resumes.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "job_description_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("job_descriptions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("overall_score", sa.Numeric(5, 2), nullable=False),
        sa.Column("skill_coverage_score", sa.Numeric(5, 2), nullable=False),
        sa.Column("tfidf_score", sa.Numeric(5, 2), nullable=False),
        sa.Column("semantic_score", sa.Numeric(5, 2), nullable=False),
        sa.Column("experience_fit_score", sa.Numeric(5, 2), nullable=True),
        sa.Column("weights_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("explanation_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("model_name", sa.String(160), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("overall_score >= 0 AND overall_score <= 100", name="ck_ar_overall_score"),
        sa.CheckConstraint(
            "skill_coverage_score >= 0 AND skill_coverage_score <= 100",
            name="ck_ar_skill_coverage_score",
        ),
        sa.CheckConstraint("tfidf_score >= 0 AND tfidf_score <= 100", name="ck_ar_tfidf_score"),
        sa.CheckConstraint("semantic_score >= 0 AND semantic_score <= 100", name="ck_ar_semantic_score"),
        sa.CheckConstraint(
            "experience_fit_score IS NULL OR (experience_fit_score >= 0 AND experience_fit_score <= 100)",
            name="ck_ar_experience_fit_score",
        ),
    )
    op.create_index("ix_analysis_results_user_created", "analysis_results", ["user_id", "created_at"])
    op.create_index("ix_analysis_results_resume_job", "analysis_results", ["resume_id", "job_description_id"])

    # 9. recommendations
    op.create_table(
        "recommendations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "analysis_result_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("analysis_results.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "skill_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("skills.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("gap_status", sa.String(32), nullable=False, server_default="catalog"),
        sa.Column("priority_score", sa.Numeric(5, 2), nullable=False, server_default="0.00"),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("provider", sa.String(120), nullable=False),
        sa.Column("url", sa.String(500), nullable=True),
        sa.Column("resource_type", sa.String(24), nullable=False, server_default="docs"),
        sa.Column("difficulty", sa.String(24), nullable=False, server_default="beginner"),
        sa.Column("estimated_hours", sa.Integer(), nullable=True),
        sa.Column("rationale", sa.Text(), nullable=True),
        sa.Column("is_sample_catalog", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "gap_status IN ('missing_required', 'missing_preferred', 'catalog')",
            name="ck_recommendations_gap_status",
        ),
        sa.CheckConstraint(
            "priority_score >= 0 AND priority_score <= 100",
            name="ck_recommendations_priority_score",
        ),
        sa.CheckConstraint(
            "resource_type IN ('docs', 'course', 'project', 'book', 'tutorial')",
            name="ck_recommendations_resource_type",
        ),
        sa.CheckConstraint(
            "difficulty IN ('beginner', 'intermediate', 'advanced')",
            name="ck_recommendations_difficulty",
        ),
        sa.CheckConstraint(
            "estimated_hours IS NULL OR estimated_hours > 0",
            name="ck_recommendations_estimated_hours",
        ),
        sa.CheckConstraint(
            "is_sample_catalog = true OR user_id IS NOT NULL",
            name="ck_recommendations_owner_or_catalog",
        ),
    )
    op.create_index("ix_recommendations_user_priority", "recommendations", ["user_id", "priority_score"])
    op.create_index("ix_recommendations_analysis_id", "recommendations", ["analysis_result_id"])
    op.create_index("ix_recommendations_skill_difficulty", "recommendations", ["skill_id", "difficulty"])

    # 10. user_activity (metadata only — never secrets, tokens, or resume text)
    op.create_table(
        "user_activity",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("action", sa.String(100), nullable=False),
        sa.Column("resource_type", sa.String(64), nullable=True),
        sa.Column("resource_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_user_activity_created_at", "user_activity", ["created_at"])
    op.create_index("ix_user_activity_user_created", "user_activity", ["user_id", "created_at"])
    op.create_index("ix_user_activity_action", "user_activity", ["action"])


def downgrade() -> None:
    op.drop_table("user_activity")
    op.drop_table("recommendations")
    op.drop_table("analysis_results")
    op.drop_table("job_skills")
    op.drop_table("job_descriptions")
    op.drop_table("resume_skills")
    op.drop_table("resumes")
    op.drop_table("skills")
    op.drop_table("refresh_sessions")
    op.drop_table("users")
