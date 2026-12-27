"""Phase 9 tests: gap ranking, prerequisite order, curated URL integrity, optional LLM off by default."""

from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlparse

import pytest

from app.ai.learning_roadmap import generate_learning_roadmap, load_curated_resources
from app.ai.llm_explainer import LLMExplainerConfig, explain_match_and_roadmap
from app.ai.skill_extractor import load_skill_taxonomy
from app.core.config import Settings


def test_curated_resources_are_valid_https_and_match_taxonomy():
    _tver, entries = load_skill_taxonomy()
    valid_slugs = {e.slug for e in entries}

    version, catalog = load_curated_resources()
    assert version
    assert len(catalog) >= 40

    for slug, item in catalog.items():
        assert slug in valid_slugs, f"Unknown taxonomy slug in curated_resources.json: {slug}"
        assert item["estimated_hours"] > 0
        assert item["topics"]
        assert item["practice_project"]
        assert item["resources"]
        for res in item["resources"]:
            parsed = urlparse(res["url"])
            assert parsed.scheme == "https", f"Non-HTTPS URL: {res['url']}"
            assert parsed.netloc and "example.com" not in parsed.netloc
            assert "invalid" not in parsed.netloc
            assert res.get("verified_at")


def test_mandatory_ranked_before_preferred_and_prerequisites_ordered():
    missing = [
        {"skill": "Kubernetes", "slug": "kubernetes", "requirement_type": "mandatory"},
        {"skill": "FastAPI", "slug": "fastapi", "requirement_type": "mandatory"},
        {"skill": "Docker", "slug": "docker", "requirement_type": "mandatory"},
        {"skill": "Python", "slug": "python", "requirement_type": "mandatory"},
        {"skill": "Redis", "slug": "redis", "requirement_type": "preferred"},
    ]
    related = [
        {"slug": "fastapi", "related_candidate_skill": "Flask", "credit": 0.60},
    ]

    roadmap = generate_learning_roadmap(missing, related_matches=related, weekly_hours=8)
    steps = roadmap["roadmap_steps"]
    orders = {s["skill_slug"]: s["order"] for s in steps}

    # Every mandatory skill precedes preferred Redis
    assert max(orders[k] for k in ("kubernetes", "fastapi", "docker", "python")) < orders["redis"]
    # Prerequisites ordered strictly before dependents
    assert orders["docker"] < orders["kubernetes"]
    assert orders["python"] < orders["fastapi"]

    # Familiarity via Flask noted and lowers FastAPI estimate
    fastapi_step = next(s for s in steps if s["skill_slug"] == "fastapi")
    assert fastapi_step["familiarity_note"] and "Flask" in fastapi_step["familiarity_note"]

    # Grouped by category & capstone generated
    assert roadmap["grouped_by_category"]
    assert roadmap["total_estimated_hours"] == roadmap["mandatory_hours"] + roadmap["preferred_hours"]
    assert roadmap["capstone_project"] is not None


def test_uncatalogued_skill_never_invents_a_url():
    roadmap = generate_learning_roadmap(
        [{"skill": "CustomInternalDSL", "slug": "custom-internal-dsl", "requirement_type": "preferred"}]
    )
    step = roadmap["roadmap_steps"][0]
    assert step["resources"] == []
    assert "no verified curated resource" in step["resource_note"].lower()


def test_llm_explainer_is_off_by_default_and_works_without_credentials():
    settings = Settings()
    assert settings.llm_explanation_enabled is False
    assert settings.llm_provider == "disabled"

    roadmap = generate_learning_roadmap(
        [{"skill": "Docker", "slug": "docker", "requirement_type": "mandatory"}]
    )
    match = {
        "overall_score": 72.5,
        "data_coverage": {"percent": 85.0},
        "components": {"technical_skills": {"evidence": {"exact_matches": [1, 2], "related_matches": [3]}}},
    }

    default_exp = explain_match_and_roadmap(match, roadmap)
    assert default_exp["mode"] == "deterministic"
    assert default_exp["llm_used"] is False
    assert "72.5/100" in default_exp["summary"]

    # Even if toggled on without credentials, falls back cleanly with zero fake LLM claims
    missing_creds = explain_match_and_roadmap(
        match, roadmap, config=LLMExplainerConfig(enabled=True, provider="custom_http", api_key="", api_url="")
    )
    assert missing_creds["llm_used"] is False
    assert "deterministic" in missing_creds["note"].lower()
