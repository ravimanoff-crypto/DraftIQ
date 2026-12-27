"""Phase 7 tests: varied job descriptions, taxonomy reuse, mandatory vs preferred, review/edit/save API."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.ai.job_nlp import extract_job_structured_data


def _slugs(items: list[dict]) -> set[str]:
    return {item["slug"] for item in items}


def test_structured_backend_jd_splits_mandatory_preferred_edu_exp_resp_certs():
    jd = """
    Responsibilities:
    - Design and build scalable FastAPI microservices and PostgreSQL schemas.
    - Collaborate with frontend engineers on REST APIs and code reviews.

    Required Qualifications:
    - 3-5 years of experience building production Python backends.
    - Strong experience in FastAPI, PostgreSQL, Docker, and Pytest.
    - B.S. in Computer Science or equivalent practical experience.

    Preferred Qualifications:
    - Familiarity with Kubernetes (k8s) and Redis task queues is a plus.
    - AWS Certified Developer certification preferred.
    """
    res = extract_job_structured_data(
        title="Backend Engineer",
        company="ExampleTech",
        raw_description=jd,
    )
    mand = _slugs(res["mandatory_skills"])
    pref = _slugs(res["preferred_skills"])

    assert {"python", "fastapi", "postgresql", "docker", "pytest", "rest-api"} <= mand
    assert {"kubernetes", "redis", "aws"} <= pref
    assert mand.isdisjoint(pref)

    assert res["experience"]["min_years"] == 3
    assert res["experience"]["max_years"] == 5
    assert res["experience"]["level_hint"] == "mid"
    assert len(res["education"]) >= 1
    assert len(res["responsibilities"]) == 2
    assert any("aws" in c["name"].lower() for c in res["certifications"])
    assert len(res["keywords"]) >= 3


def test_frontend_jd_uses_js_synonym_and_never_matches_java():
    jd = """
    Requirements:
    - Proficient in JS, TS, React.js, Tailwind CSS, and Vitest.
    - Build accessible monochrome interfaces and consume REST APIs.
    """
    res = extract_job_structured_data(title="Frontend Engineer", raw_description=jd)
    mand = _slugs(res["mandatory_skills"])
    assert {"javascript", "typescript", "react", "tailwindcss", "vitest", "rest-api"} <= mand
    assert "java" not in mand


def test_systems_jd_distinguishes_c_cpp_and_csharp():
    jd = """
    Must Have:
    - 5+ years programming in C, C++, and C# for high-performance services.
    - Experience with .NET and Git.
    """
    res = extract_job_structured_data(title="Senior Systems Engineer", raw_description=jd)
    mand = _slugs(res["mandatory_skills"])
    assert {"c", "cpp", "csharp", "dotnet", "git"} <= mand
    assert res["experience"]["min_years"] == 5
    assert res["experience"]["level_hint"] == "senior"


def test_data_science_jd_handles_r_and_ignores_decoy_initials():
    jd = """
    Reporting to R. Patel in our R&D analytics org.

    Requirements:
    - Python, R, SQL, and scikit-learn for statistical modeling.
    - Strong communication and problem solving skills.

    Nice to Have:
    - Exposure to PyTorch and Natural Language Processing (NLP).
    """
    res = extract_job_structured_data(title="Data Scientist", raw_description=jd)
    mand = _slugs(res["mandatory_skills"])
    pref = _slugs(res["preferred_skills"])
    assert {"python", "r", "sql", "scikit-learn", "communication", "problem-solving"} <= mand
    assert {"pytorch", "nlp"} <= pref


def test_unstructured_jd_without_headings_still_extracts_cleanly():
    jd = (
        "We are looking for a Lead Applied ML Engineer with 7+ years experience to "
        "build document pipelines using Python, spaCy, Sentence Transformers, and PostgreSQL. "
        "Kubernetes and CKA certification are a bonus. Master's degree in CS preferred."
    )
    res = extract_job_structured_data(title="Lead ML Engineer", raw_description=jd)
    mand = _slugs(res["mandatory_skills"])
    pref = _slugs(res["preferred_skills"])
    assert {"python", "spacy", "sentence-transformers", "postgresql"} <= mand
    assert "kubernetes" in pref
    assert res["experience"]["level_hint"] == "lead"
    assert res["education"][0]["requirement_type"] == "preferred"
    assert any("cka" in c["name"].lower() for c in res["certifications"])


def test_skill_promoted_to_mandatory_if_both_required_and_preferred():
    jd = """
    Preferred:
    - Docker is a plus.

    Requirements:
    - Must have Docker and FastAPI experience.
    """
    res = extract_job_structured_data(title="Platform Dev", raw_description=jd)
    assert "docker" in _slugs(res["mandatory_skills"])
    assert "docker" not in _slugs(res["preferred_skills"])


def test_api_parse_preview_review_edit_save_and_isolation(client: TestClient):
    reg_a = client.post(
        "/api/v1/auth/register",
        json={"email": "jd_a@example.com", "full_name": "JD A", "password": "StrongPassword!2026"},
    )
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}
    reg_b = client.post(
        "/api/v1/auth/register",
        json={"email": "jd_b@example.com", "full_name": "JD B", "password": "StrongPassword!2026"},
    )
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    raw_jd = (
        "Requirements:\n- 2-4 years with JS, Python, FastAPI, PostgreSQL.\n"
        "Preferred:\n- Docker is a plus.\n"
        "Responsibilities:\n- Design and maintain API services.\n"
    )

    # 1. Parse preview does NOT persist a job row
    parsed = client.post(
        "/api/v1/job-descriptions/parse",
        headers=headers_a,
        json={"title": "API Engineer", "company": "Acme Sample", "raw_description": raw_jd},
    )
    assert parsed.status_code == 200, parsed.text
    preview = parsed.json()
    assert "javascript" in _slugs(preview["mandatory_skills"])
    assert "java" not in _slugs(preview["mandatory_skills"])
    assert client.get("/api/v1/job-descriptions?include_samples=false", headers=headers_a).json() == []

    # 2. User edits (moves Docker to mandatory, removes FastAPI? keeps edited list) and saves
    saved = client.post(
        "/api/v1/job-descriptions",
        headers=headers_a,
        json={
            "title": "API Engineer (Edited)",
            "company": "Acme Sample",
            "raw_description": raw_jd,
            "mandatory_skills": [
                {"slug": "python", "name": "Python", "category": "programming", "kind": "technical"},
                {"slug": "docker", "name": "Docker", "category": "cloud_devops", "kind": "technical"},
            ],
            "preferred_skills": [
                {"slug": "redis", "name": "Redis", "category": "database", "kind": "technical"},
            ],
            "responsibilities": ["Own backend API reliability and tests."],
            "keywords": ["fastapi", "postgresql", "reliability"],
        },
    )
    assert saved.status_code == 201, saved.text
    job_id = saved.json()["id"]
    pjson = saved.json()["parsed_json"]
    assert pjson["meta"]["user_reviewed"] is True
    assert _slugs(pjson["mandatory_skills"]) == {"python", "docker"}
    assert _slugs(pjson["preferred_skills"]) == {"redis"}

    # 3. User B cannot read, update, or delete User A's saved job (404)
    assert client.get(f"/api/v1/job-descriptions/{job_id}", headers=headers_b).status_code == 404
    assert client.patch(f"/api/v1/job-descriptions/{job_id}", headers=headers_b, json={"title": "X"}).status_code == 404
    assert client.delete(f"/api/v1/job-descriptions/{job_id}", headers=headers_b).status_code == 404
