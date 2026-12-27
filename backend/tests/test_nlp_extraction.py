"""Phase 6 tests: spaCy PhraseMatcher rules, no-naive-substring checks, entities, eval, and correction API."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.ai.evaluation import evaluate_dataset
from app.ai.resume_nlp import extract_resume_structured_data
from app.ai.skill_extractor import load_skill_taxonomy


def _tech_slugs(text: str) -> set[str]:
    result = extract_resume_structured_data(text)
    return {item["slug"] for item in result["technical_skills"]}


def _soft_slugs(text: str) -> set[str]:
    result = extract_resume_structured_data(text)
    return {item["slug"] for item in result["soft_skills"]}


def test_taxonomy_contains_technical_soft_and_synonyms():
    version, entries = load_skill_taxonomy()
    assert version
    by_slug = {e.slug: e for e in entries}
    assert "JS" in by_slug["javascript"].synonyms
    assert by_slug["communication"].kind == "soft"
    assert by_slug["c"].ambiguous_short is True
    assert by_slug["r"].ambiguous_short is True


def test_java_never_matches_javascript_and_js_synonym_works():
    js_only = "SKILLS\nJavaScript, JS, ECMAScript, TypeScript"
    slugs = _tech_slugs(js_only)
    assert "javascript" in slugs
    assert "typescript" in slugs
    assert "java" not in slugs

    java_only = "SKILLS\nJava, Spring Boot"
    slugs_java = _tech_slugs(java_only)
    assert "java" in slugs_java
    assert "javascript" not in slugs_java


def test_c_cpp_csharp_and_r_distinguished_cleanly():
    assert _tech_slugs("SKILLS\nC++, Docker") == {"cpp", "docker"}
    assert _tech_slugs("SKILLS\nC#, .NET") == {"csharp", "dotnet"}
    assert _tech_slugs("SKILLS\nC, C++, C#, R") == {"c", "cpp", "csharp", "r"}

    # Ambiguous single-letter prose traps must NOT trigger false positives!
    traps = (
        "R. Patel\n\nSUMMARY\n"
        "Leading R&D initiatives and C-level strategy. Ready to go to the next meeting.\n"
        "Worked with R. Smith on budgeting."
    )
    assert _tech_slugs(traps) == set()


def test_github_url_in_header_does_not_fabricate_git_skill():
    text = "Alex Fictional\nhttps://github.com/alexfictional\n\nSKILLS\nPython"
    slugs = _tech_slugs(text)
    assert "python" in slugs
    assert "git" not in slugs


def test_structured_entities_include_evidence_and_confidence():
    text = (
        "Jordan Example\n"
        "jordan@invalid.test | 555-010-2026 | Austin, TX\n"
        "https://linkedin.com/in/jordanexample\n\n"
        "SUMMARY\nBackend engineer skilled in communication and JS.\n\n"
        "SKILLS\nPython, FastAPI, PostgreSQL, Teamwork\n\n"
        "EXPERIENCE\nSoftware Engineer - ExampleTech (2023 - Present)\n"
        "- Built REST APIs using Python and FastAPI.\n\n"
        "EDUCATION\nB.S. Computer Science - Fictional University (2019 - 2023)\n\n"
        "PROJECTS\nDocLens: Built PDF parser using Python.\n\n"
        "CERTIFICATIONS\nAWS Certified Cloud Practitioner (2024)"
    )
    res = extract_resume_structured_data(text)
    assert res["contact"]["email"]["value"] == "jordan@invalid.test"
    assert res["contact"]["linkedin"]["value"].endswith("jordanexample")
    assert 0.0 <= res["contact"]["email"]["confidence"] <= 1.0
    assert res["contact"]["email"]["evidence"]

    assert {"python", "fastapi", "postgresql", "javascript", "rest-api"} <= {
        s["slug"] for s in res["technical_skills"]
    }
    assert {"communication", "teamwork"} <= {s["slug"] for s in res["soft_skills"]}

    for skill in res["technical_skills"] + res["soft_skills"]:
        assert skill["evidence"]
        assert 0.0 < skill["confidence"] <= 0.99
        assert "confidence_breakdown" in skill

    assert len(res["education"]) == 1 and res["education"][0]["evidence"]
    assert len(res["experience"]) == 1 and res["experience"][0]["highlights"]
    assert len(res["projects"]) == 1 and "Python" in res["projects"][0]["technologies"]
    assert len(res["certifications"]) == 1 and res["certifications"][0]["year"] == "2024"


def test_hand_labelled_eval_set_reports_precision_and_recall():
    report = evaluate_dataset()
    assert report["sample_count"] == 8
    overall = report["overall"]
    assert 0.0 <= overall["precision"] <= 1.0
    assert 0.0 <= overall["recall"] <= 1.0
    assert 0.0 <= overall["f1"] <= 1.0
    # Ensure high baseline quality on synthetic hand-labelled traps
    assert report["by_category"]["technical_skills"]["precision"] >= 0.9
    assert report["by_category"]["technical_skills"]["recall"] >= 0.9
    assert report["by_category"]["soft_skills"]["precision"] >= 0.9
    assert report["by_category"]["soft_skills"]["recall"] >= 0.9


def test_api_extract_and_user_correction_endpoints(client: TestClient):
    reg_a = client.post(
        "/api/v1/auth/register",
        json={"email": "nlp_a@example.com", "full_name": "NLP A", "password": "StrongPassword!2026"},
    )
    assert reg_a.status_code == 201
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

    reg_b = client.post(
        "/api/v1/auth/register",
        json={"email": "nlp_b@example.com", "full_name": "NLP B", "password": "StrongPassword!2026"},
    )
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    # Upload single-column fictional resume via Phase 5 route
    from tests.fixtures.generate_resumes import build_single_column_pdf

    up = client.post(
        "/api/v1/resumes/upload",
        headers=headers_a,
        files={"file": ("jordan.pdf", build_single_column_pdf(), "application/pdf")},
    )
    assert up.status_code == 201
    resume_id = up.json()["id"]

    # Run Phase 6 NLP extraction
    ext = client.post(f"/api/v1/resumes/{resume_id}/extract", headers=headers_a)
    assert ext.status_code == 200, ext.text
    payload = ext.json()
    assert payload["meta"]["engine"] == "spacy_phrasematcher"
    assert any(s["slug"] == "python" for s in payload["technical_skills"])

    # User B cannot extract or correct User A's resume (404)
    assert client.post(f"/api/v1/resumes/{resume_id}/extract", headers=headers_b).status_code == 404
    assert (
        client.patch(
            f"/api/v1/resumes/{resume_id}/extraction",
            headers=headers_b,
            json={"technical_skills": []},
        ).status_code
        == 404
    )

    # User A corrects contact email and adds a manual skill
    corrected_skills = [
        {"slug": "python", "name": "Python", "category": "programming", "kind": "technical"},
        {"slug": "docker", "name": "Docker", "category": "cloud_devops", "kind": "technical"},
    ]
    patch = client.patch(
        f"/api/v1/resumes/{resume_id}/extraction",
        headers=headers_a,
        json={
            "contact": {"name": "Jordan Corrected", "email": "corrected@invalid.test"},
            "technical_skills": corrected_skills,
        },
    )
    assert patch.status_code == 200, patch.text
    updated = patch.json()
    assert updated["contact"]["email"]["value"] == "corrected@invalid.test"
    assert updated["contact"]["email"]["confidence"] == 1.0
    assert updated["contact"]["email"]["source"] == "manual_edit"
    assert {s["slug"] for s in updated["technical_skills"]} == {"python", "docker"}
    assert all(s["source"] == "manual_edit" and s["confidence"] == 1.0 for s in updated["technical_skills"])

    # Taxonomy endpoint lists skills including JavaScript / JS synonym
    skills_resp = client.get("/api/v1/skills?q=java", headers=headers_a)
    assert skills_resp.status_code == 200
    assert any(item["slug"] == "javascript" for item in skills_resp.json())
