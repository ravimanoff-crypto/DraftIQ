"""Owner-scoped resource schemas (Phase 4 metadata & cross-user isolation endpoints)."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ResumeCreateRequest(BaseModel):
    original_filename: str = Field(min_length=1, max_length=255)
    file_size_bytes: int = Field(default=0, ge=0)
    mime_type: str = Field(default="application/pdf", max_length=100)
    model_config = ConfigDict(extra="forbid")


class ResumeUpdateRequest(BaseModel):
    original_filename: str = Field(min_length=1, max_length=255)
    model_config = ConfigDict(extra="forbid")


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    original_filename: str
    file_size_bytes: int
    mime_type: str
    status: str
    extraction_method: str | None
    page_count: int | None
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class ResumeDetailResponse(ResumeResponse):
    sha256_hash: str | None = None
    sections_json: dict | None = None
    text_preview: str = ""
    is_truncated: bool = False


class ResumePreviewResponse(BaseModel):
    id: UUID
    original_filename: str
    file_size_bytes: int
    status: str
    extraction_method: str | None
    page_count: int | None
    error_code: str | None
    error_message: str | None
    sections: dict
    text_preview: str
    is_truncated: bool
    updated_at: datetime


class ManualSkillInput(BaseModel):
    slug: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="other", max_length=64)
    kind: Literal["technical", "soft"] = "technical"


class ExtractionCorrectionRequest(BaseModel):
    contact: dict[str, str | None] | None = None
    technical_skills: list[ManualSkillInput] | None = None
    soft_skills: list[ManualSkillInput] | None = None
    education: list[dict] | None = None
    experience: list[dict] | None = None
    projects: list[dict] | None = None
    certifications: list[dict] | None = None

    model_config = ConfigDict(extra="forbid")


class TaxonomySkillResponse(BaseModel):
    slug: str
    name: str
    category: str
    kind: Literal["technical", "soft"]
    synonyms: list[str]


class JobParseRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    company: str | None = Field(default=None, max_length=160)
    raw_description: str = Field(min_length=20, max_length=20000)
    model_config = ConfigDict(extra="forbid")


class JobSkillReviewInput(BaseModel):
    slug: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="other", max_length=64)
    kind: Literal["technical", "soft"] = "technical"


class JobCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    company: str | None = Field(default=None, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    raw_description: str = Field(min_length=20, max_length=20000)
    experience_level: Literal["entry", "mid", "senior", "lead"] | None = None
    # Optional reviewed extraction fields submitted after user edits the parse preview.
    mandatory_skills: list[JobSkillReviewInput] | None = None
    preferred_skills: list[JobSkillReviewInput] | None = None
    education: list[dict] | None = None
    experience: dict | None = None
    responsibilities: list[str] | None = None
    certifications: list[dict] | None = None
    keywords: list[str] | None = None
    model_config = ConfigDict(extra="forbid")


class JobUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    company: str | None = Field(default=None, max_length=160)
    location: str | None = Field(default=None, max_length=160)
    raw_description: str | None = Field(default=None, min_length=20, max_length=20000)
    experience_level: Literal["entry", "mid", "senior", "lead"] | None = None
    mandatory_skills: list[JobSkillReviewInput] | None = None
    preferred_skills: list[JobSkillReviewInput] | None = None
    education: list[dict] | None = None
    experience: dict | None = None
    responsibilities: list[str] | None = None
    certifications: list[dict] | None = None
    keywords: list[str] | None = None
    model_config = ConfigDict(extra="forbid")


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_user_id: UUID | None
    title: str
    company: str | None
    location: str | None
    raw_description: str
    experience_level: str | None
    parsed_json: dict | None = None
    is_sample: bool
    created_at: datetime
    updated_at: datetime


class AnalysisRunRequest(BaseModel):
    resume_id: UUID
    job_description_id: UUID
    model_config = ConfigDict(extra="forbid")


class AnalysisResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    resume_id: UUID
    job_description_id: UUID
    overall_score: Decimal
    skill_coverage_score: Decimal
    tfidf_score: Decimal
    semantic_score: Decimal
    experience_fit_score: Decimal | None
    weights_json: dict
    explanation_json: dict
    model_name: str | None
    created_at: datetime


class RecommendationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID | None
    analysis_result_id: UUID | None
    skill_id: UUID
    gap_status: str
    priority_score: Decimal
    title: str
    provider: str
    url: str | None
    resource_type: str
    difficulty: str
    estimated_hours: int | None
    rationale: str | None
    is_sample_catalog: bool
    created_at: datetime
