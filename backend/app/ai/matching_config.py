"""Configurable weights and policy settings for the pure DraftIQ matching engine."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class MatchingWeights:
    """Top-level component weights (default sums to 1.00 = 100%)."""

    technical_skills: float = 0.50
    semantic_similarity: float = 0.20
    experience: float = 0.15
    education: float = 0.10
    project_relevance: float = 0.05

    def __post_init__(self) -> None:
        values = self.as_dict()
        for name, val in values.items():
            if val < 0:
                raise ValueError(f"Weight '{name}' must be non-negative (got {val}).")
        if sum(values.values()) <= 0:
            raise ValueError("At least one matching component weight must be positive.")

    def as_dict(self) -> dict[str, float]:
        return {
            "technical_skills": float(self.technical_skills),
            "semantic_similarity": float(self.semantic_similarity),
            "experience": float(self.experience),
            "education": float(self.education),
            "project_relevance": float(self.project_relevance),
        }


@dataclass(frozen=True)
class MatchingConfig:
    """Complete configurable parameters for scoring behavior."""

    weights: MatchingWeights = MatchingWeights()
    mandatory_skill_share: float = 0.80
    preferred_skill_share: float = 0.20
    # Global partial-credit factor for related skills (0.50 = documented edge weights verbatim).
    related_skill_credit: float = 0.50
    tfidf_share: float = 0.30
    embedding_share: float = 0.70
    embedding_model_name: str = "sentence-transformers/all-MiniLM-L6-v2"
    # Kept False by default so missing embedding models never silently downgrade scoring.
    allow_tfidf_only_fallback: bool = False

    def __post_init__(self) -> None:
        if self.mandatory_skill_share < 0 or self.preferred_skill_share < 0:
            raise ValueError("Skill share weights must be non-negative.")
        if self.mandatory_skill_share + self.preferred_skill_share <= 0:
            raise ValueError("Mandatory + preferred skill shares must sum to > 0.")
        if not (0.0 <= self.related_skill_credit <= 0.90):
            raise ValueError("related_skill_credit must be between 0.0 and 0.90.")
        if self.tfidf_share < 0 or self.embedding_share < 0:
            raise ValueError("Semantic sub-weights must be non-negative.")
        if self.tfidf_share + self.embedding_share <= 0:
            raise ValueError("TF-IDF + embedding shares must sum to > 0.")
