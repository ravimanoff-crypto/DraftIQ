"""Integration tests for auth lifecycle, rate limiting, role checks, and cross-user isolation."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.analysis import AnalysisResult, Recommendation
from app.models.job import JobDescription
from app.models.skill import Skill
from app.models.user import User

CSRF_HEADERS = {"X-Requested-With": "DraftIQ"}


def _register(client: TestClient, email: str, password: str = "StrongPass!2026") -> dict:
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Test User", "password": password},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_login_refresh_rotation_reuse_detection_and_logout(client: TestClient):
    reg = _register(client, "alice@example.com")
    access = reg["access_token"]
    old_refresh = client.cookies.get("draftiq_refresh")
    assert old_refresh is not None

    # Duplicate register (case-insensitive)
    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "ALICE@example.com", "full_name": "Alice", "password": "StrongPass!2026"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"

    # Protected /me works
    me = client.get("/api/v1/auth/me", headers=_auth(access))
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"
    assert "password_hash" not in me.json()

    # Non-admin denied admin route
    adm = client.get("/api/v1/auth/admin/ping", headers=_auth(access))
    assert adm.status_code == 403
    assert adm.json()["error"]["code"] == "FORBIDDEN"

    # Refresh without CSRF header rejected
    no_csrf = client.post("/api/v1/auth/refresh")
    assert no_csrf.status_code == 403
    assert no_csrf.json()["error"]["code"] == "CSRF_HEADER_MISSING"

    # Refresh from disallowed Origin rejected
    bad_origin = client.post(
        "/api/v1/auth/refresh",
        headers={**CSRF_HEADERS, "Origin": "https://evil.example.com"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["error"]["code"] == "INVALID_ORIGIN"

    # Valid refresh rotates token
    refreshed = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert refreshed.status_code == 200
    new_refresh = client.cookies.get("draftiq_refresh")
    assert new_refresh and new_refresh != old_refresh

    # Reuse of old rotated token triggers reuse detection (401 REFRESH_REVOKED)
    client.cookies.set("draftiq_refresh", old_refresh, path="/api/v1/auth")
    reused = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert reused.status_code == 401
    assert reused.json()["error"]["code"] == "REFRESH_REVOKED"

    # Newly rotated token in the same compromised family is now revoked too!
    client.cookies.set("draftiq_refresh", new_refresh, path="/api/v1/auth")
    family_dead = client.post("/api/v1/auth/refresh", headers=CSRF_HEADERS)
    assert family_dead.status_code == 401

    # Login again & logout cleanly
    logged = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass!2026"},
    )
    assert logged.status_code == 200
    out = client.post("/api/v1/auth/logout", headers=CSRF_HEADERS)
    assert out.status_code == 204


def test_auth_login_rate_limiting(client: TestClient):
    _register(client, "bob@example.com")
    statuses = []
    for _ in range(7):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "bob@example.com", "password": "wrong-password"},
        )
        statuses.append(resp.status_code)
    assert 401 in statuses
    assert 429 in statuses


def test_user_a_cannot_read_modify_or_delete_user_b_data(
    client: TestClient, pg_session: Session
):
    user_a = _register(client, "usera@example.com")
    token_a = user_a["access_token"]
    user_b = _register(client, "userb@example.com")
    token_b = user_b["access_token"]

    # User B creates private resume & job description
    resume_b = client.post(
        "/api/v1/resumes",
        headers=_auth(token_b),
        json={"original_filename": "user_b_secret.pdf", "file_size_bytes": 12000},
    )
    assert resume_b.status_code == 201
    resume_b_id = resume_b.json()["id"]

    job_b = client.post(
        "/api/v1/job-descriptions",
        headers=_auth(token_b),
        json={
            "title": "Private Staff Role",
            "raw_description": "Private description for user B with Python and PostgreSQL.",
        },
    )
    assert job_b.status_code == 201
    job_b_id = job_b.json()["id"]

    # Seed skill, analysis_result, recommendation owned by User B + one read-only sample job
    owner_b = pg_session.query(User).filter(User.email == "userb@example.com").one()
    skill = Skill(slug="python", name="Python", category="programming")
    sample_job = JobDescription(
        owner_user_id=None,
        title="Sample Backend Role",
        raw_description="Sample job description visible to all authenticated users.",
        is_sample=True,
    )
    pg_session.add_all([skill, sample_job])
    pg_session.flush()

    ar_b = AnalysisResult(
        user_id=owner_b.id,
        resume_id=UUID(resume_b_id),
        job_description_id=UUID(job_b_id),
        overall_score=Decimal("80.00"),
        skill_coverage_score=Decimal("75.00"),
        tfidf_score=Decimal("70.00"),
        semantic_score=Decimal("88.00"),
    )
    pg_session.add(ar_b)
    pg_session.flush()

    rec_b = Recommendation(
        user_id=owner_b.id,
        analysis_result_id=ar_b.id,
        skill_id=skill.id,
        gap_status="missing_required",
        priority_score=Decimal("90.00"),
        title="Private Rec for B",
        provider="Docs",
        is_sample_catalog=False,
    )
    pg_session.add(rec_b)
    pg_session.commit()

    # User A lists contain ZERO of User B's private records
    assert client.get("/api/v1/resumes", headers=_auth(token_a)).json() == []
    jobs_a = client.get("/api/v1/job-descriptions?include_samples=false", headers=_auth(token_a)).json()
    assert jobs_a == []
    assert client.get("/api/v1/analysis-results", headers=_auth(token_a)).json() == []
    assert client.get("/api/v1/recommendations", headers=_auth(token_a)).json() == []

    # User A cannot READ, UPDATE, or DELETE User B's resume (returns 404 to hide existence)
    assert client.get(f"/api/v1/resumes/{resume_b_id}", headers=_auth(token_a)).status_code == 404
    assert (
        client.patch(
            f"/api/v1/resumes/{resume_b_id}",
            headers=_auth(token_a),
            json={"original_filename": "hijacked.pdf"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/resumes/{resume_b_id}", headers=_auth(token_a)).status_code == 404

    # User A cannot READ, UPDATE, or DELETE User B's job description
    assert client.get(f"/api/v1/job-descriptions/{job_b_id}", headers=_auth(token_a)).status_code == 404
    assert (
        client.patch(
            f"/api/v1/job-descriptions/{job_b_id}",
            headers=_auth(token_a),
            json={"title": "Hijacked Title"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/job-descriptions/{job_b_id}", headers=_auth(token_a)).status_code == 404

    # User A cannot READ or DELETE User B's analysis_result or recommendation
    assert client.get(f"/api/v1/analysis-results/{ar_b.id}", headers=_auth(token_a)).status_code == 404
    assert client.delete(f"/api/v1/analysis-results/{ar_b.id}", headers=_auth(token_a)).status_code == 404
    assert client.get(f"/api/v1/recommendations/{rec_b.id}", headers=_auth(token_a)).status_code == 404
    assert client.delete(f"/api/v1/recommendations/{rec_b.id}", headers=_auth(token_a)).status_code == 404

    # User A CAN read sample job template, but CANNOT modify or delete it (403)
    assert client.get(f"/api/v1/job-descriptions/{sample_job.id}", headers=_auth(token_a)).status_code == 200
    assert (
        client.patch(
            f"/api/v1/job-descriptions/{sample_job.id}",
            headers=_auth(token_a),
            json={"title": "Tampered"},
        ).status_code
        == 403
    )
    assert (
        client.delete(f"/api/v1/job-descriptions/{sample_job.id}", headers=_auth(token_a)).status_code
        == 403
    )

    # User B's data remains completely intact
    still_there = client.get(f"/api/v1/resumes/{resume_b_id}", headers=_auth(token_b))
    assert still_there.status_code == 200
    assert still_there.json()["original_filename"] == "user_b_secret.pdf"
