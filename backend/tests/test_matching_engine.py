"""Phase 8 tests: pure explainable matching engine, score ranges, rescaling, singleton loader."""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

from app.ai.embeddings import embedding_registry, get_embedding_model
from app.ai.matcher import score_resume_job_match
from app.ai.matching_config import MatchingConfig, MatchingWeights


class _StubEmbedder:
    def __init__(self, similarity_vector_pair: tuple[list[float], list[float]]):
        self.model_name = "stub-deterministic-embedder"
        self._pair = similarity_vector_pair

    def encode(self, texts):
        return [self._pair[0], self._pair[1]]


def test_matching_modules_have_zero_web_or_db_imports():
    ai_dir = Path(__file__).resolve().parents[1] / "app" / "ai"
    forbidden = {"fastapi", "starlette", "sqlalchemy", "alembic", "psycopg", "requests", "httpx"}
    for filename in ("matching_config.py", "embeddings.py", "matcher.py"):
        tree = ast.parse((ai_dir / filename).read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in forbidden, f"{filename} imports {alias.name}"
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in forbidden, f"{filename} imports {node.module}"


def test_embedding_model_loads_exactly_once_per_name():
    embedding_registry.reset_for_tests()
    calls = {"count": 0}

    def _fake_loader(name: str):
        calls["count"] += 1
        return _StubEmbedder(([1.0, 0.0], [1.0, 0.0]))

    first = get_embedding_model("test-model-x", loader=_fake_loader)
    second = get_embedding_model("test-model-x", loader=_fake_loader)
    assert first is second
    assert calls["count"] == 1
    assert embedding_registry.load_counts["test-model-x"] == 1
    embedding_registry.reset_for_tests()


def test_strong_match_scores_in_high_range():
    resume = {
        "text": "Senior Python FastAPI PostgreSQL Docker Pytest engineer building scalable REST APIs and migrations.",
        "technical_skills": [
            {"slug": "python", "name": "Python", "evidence": "SKILLS: Python"},
            {"slug": "fastapi", "name": "FastAPI", "evidence": "Built FastAPI APIs"},
            {"slug": "postgresql", "name": "PostgreSQL", "evidence": "Modeled PostgreSQL"},
            {"slug": "docker", "name": "Docker", "evidence": "Docker Compose deploys"},
            {"slug": "pytest", "name": "Pytest", "evidence": "Pytest CI suites"},
            {"slug": "redis", "name": "Redis", "evidence": "Redis task cache"},
        ],
        "experience_years": 5.0,
        "education": [{"degree": "B.S. in Computer Science"}],
        "projects": [
            {
                "name": "API Gateway",
                "description": "Built REST APIs with Python, FastAPI, PostgreSQL, and Docker.",
                "technologies": ["Python", "FastAPI", "PostgreSQL", "Docker"],
            }
        ],
    }
    job = {
        "raw_description": "Seeking Python FastAPI PostgreSQL Docker Pytest backend engineer with REST APIs experience.",
        "mandatory_skills": [
            {"slug": "python", "name": "Python"},
            {"slug": "fastapi", "name": "FastAPI"},
            {"slug": "postgresql", "name": "PostgreSQL"},
            {"slug": "docker", "name": "Docker"},
            {"slug": "pytest", "name": "Pytest"},
        ],
        "preferred_skills": [{"slug": "redis", "name": "Redis"}],
        "experience": {"min_years": 4, "max_years": 6},
        "education": [{"requirement": "B.S. in Computer Science"}],
        "keywords": ["python", "fastapi", "postgresql", "docker", "apis"],
    }

    result = score_resume_job_match(
        resume, job, embedder=_StubEmbedder(([0.95, 0.3], [0.95, 0.3]))
    )
    assert 85.0 <= result["overall_score"] <= 100.0
    assert result["data_coverage"]["percent"] == 100.0
    assert result["data_coverage"]["excluded_components"] == []
    assert len(result["components"]["technical_skills"]["evidence"]["exact_matches"]) == 6
    assert result["components"]["technical_skills"]["evidence"]["related_matches"] == []


def test_related_skills_earn_partial_credit_and_stay_separate_from_exact_matches():
    resume = {
        "text": "Backend developer experienced in Python, Flask, MySQL, and Docker.",
        "technical_skills": [
            {"slug": "python", "name": "Python", "evidence": "SKILLS: Python"},
            {"slug": "flask", "name": "Flask", "evidence": "Built Flask APIs"},
            {"slug": "mysql", "name": "MySQL", "evidence": "Designed MySQL schemas"},
        ],
        "experience_years": 2.0,
    }
    job = {
        "raw_description": "Need Python, FastAPI, PostgreSQL, and Kubernetes experience.",
        "mandatory_skills": [
            {"slug": "python", "name": "Python"},
            {"slug": "fastapi", "name": "FastAPI"},
            {"slug": "postgresql", "name": "PostgreSQL"},
        ],
        "preferred_skills": [{"slug": "kubernetes", "name": "Kubernetes"}],
        "experience": {"min_years": 3},
    }

    result = score_resume_job_match(
        resume, job, embedder=_StubEmbedder(([0.8, 0.6], [0.7, 0.7]))
    )
    tech_ev = result["components"]["technical_skills"]["evidence"]
    # Exact matches contain ONLY Python (NOT Flask/FastAPI or MySQL/PostgreSQL!)
    assert [m["slug"] for m in tech_ev["exact_matches"]] == ["python"]
    related_slugs = {m["slug"] for m in tech_ev["related_matches"]}
    assert related_slugs == {"fastapi", "postgresql"}
    assert [m["slug"] for m in tech_ev["missing_skills"]] == ["kubernetes"]

    # Partial credit lifts tech score cleanly above exact-only (33.3% * 0.8 = 26.7%) yet well below 100%
    tech_score = result["components"]["technical_skills"]["score"]
    assert 45.0 <= tech_score <= 75.0
    # Education (10%) & Project relevance (5%) missing -> 85% coverage!
    assert result["data_coverage"]["percent"] == 85.0
    assert set(result["data_coverage"]["excluded_components"]) == {"education", "project_relevance"}
    assert pytest.approx(sum(result["weights"]["effective"].values()), abs=0.001) == 1.0


def test_semantic_similarity_never_proves_a_skill():
    resume = {
        "text": "Seasoned manager fluent in leadership, teamwork, agile delivery, and stakeholder planning.",
        "technical_skills": [],
    }
    job = {
        "raw_description": "Python FastAPI PostgreSQL Kubernetes Docker Rust distributed systems engineer.",
        "mandatory_skills": [
            {"slug": "python", "name": "Python"},
            {"slug": "fastapi", "name": "FastAPI"},
            {"slug": "postgresql", "name": "PostgreSQL"},
        ],
        "preferred_skills": [{"slug": "kubernetes", "name": "Kubernetes"}],
    }

    # Even with a 100% identical fake embedding vector, NO skills may be marked matched!
    result = score_resume_job_match(
        resume, job, embedder=_StubEmbedder(([1.0, 0.0], [1.0, 0.0]))
    )
    tech = result["components"]["technical_skills"]
    assert tech["score"] == 0.0
    assert tech["evidence"]["exact_matches"] == []
    assert tech["evidence"]["related_matches"] == []
    assert len(tech["evidence"]["missing_skills"]) == 4
    # Because tech is 50% and semantic is 20% (rescaled to 71.4% / 28.6%), overall stays low (<= 25)
    assert result["overall_score"] <= 25.0
    assert "never counted as proof" in result["policy_notice"].lower()


def test_configurable_weights_and_partial_data_rescaling():
    resume = {
        "text": "Python engineer.",
        "technical_skills": [{"slug": "python", "name": "Python"}],
    }
    job = {
        "raw_description": "Looking for Python specialist.",
        "mandatory_skills": [{"slug": "python", "name": "Python"}],
    }
    custom = MatchingConfig(
        weights=MatchingWeights(
            technical_skills=0.60,
            semantic_similarity=0.10,
            experience=0.10,
            education=0.10,
            project_relevance=0.10,
        )
    )
    result = score_resume_job_match(
        resume, job, config=custom, embedder=_StubEmbedder(([1.0, 0.0], [1.0, 0.0]))
    )
    # Only technical_skills (60%) is available (text < 20 chars -> semantic excluded too!)
    assert result["data_coverage"]["available_components"] == ["technical_skills"]
    assert result["data_coverage"]["percent"] == 60.0
    assert result["weights"]["effective"]["technical_skills"] == 1.0
    assert result["overall_score"] == 100.0
