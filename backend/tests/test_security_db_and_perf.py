"""Phase 12 audit suite: security headers, slug collision guards, rate-limiter pruning,
PostgreSQL constraint/cascade enforcement, full E2E API journey, and performance budgets.

Pure unit/security/perf tests run without PostgreSQL.
Tests using `pg_session` or `client` require TEST_DATABASE_URL pointing at PostgreSQL.
"""

from __future__ import annotations

import time
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai.job_nlp import extract_job_structured_data
from app.ai.learning_roadmap import generate_learning_roadmap
from app.ai.matcher import score_resume_job_match
from app.ai.resume_nlp import extract_resume_structured_data
from app.core.rate_limit import InMemoryRateLimiter
from app.core.slug import slugify_skill
from app.main import create_app
from app.models.activity import UserActivity
from app.models.analysis import AnalysisResult
from app.models.job import JobDescription
from app.models.resume import Resume, ResumeSkill
from app.models.skill import Skill
from app.models.user import User
from app.routes.resources import _safe_attachment_filename
from app.services.storage_service import LocalStorageBackend, storage_dependency
from tests.fixtures.generate_resumes import build_single_column_pdf

CSRF_HEADERS = {"X-Requested-With": "DraftIQ"}


class _StubEmbedder:
    model_name = "stub-phase12-embedder"

    def encode(self, texts):
        return [[0.9, 0.435], [0.85, 0.526]]


# --- Unit & Security Tests (no DB required) ---


def test_slugify_skill_avoids_punctuation_collisions():
    assert slugify_skill("C") == "c"
    assert slugify_skill("C++") == "cpp"
    assert slugify_skill("C#") == "csharp"
    assert slugify_skill("F#") == "fsharp"
    assert slugify_skill(".NET") == "dotnet"
    assert slugify_skill("CI/CD") == "cicd"
    assert slugify_skill("Node.js") == "nodejs"
    assert slugify_skill("Next.js") == "nextjs"
    assert len({slugify_skill("C"), slugify_skill("C++"), slugify_skill("C#")}) == 3


def test_safe_attachment_filename_sanitizes_headers_and_paths():
    assert _safe_attachment_filename('../../evil"\r\nX-Inject: 1.pdf') == "evilX-Inject 1.pdf"
    assert _safe_attachment_filename("   /\\..\r\n") == "resume.pdf"
    assert _safe_attachment_filename("Jordan_Taylor-Resume 2026.pdf") == "Jordan_Taylor-Resume 2026.pdf"


def test_rate_limiter_prunes_stale_buckets_to_bound_memory():
    limiter = InMemoryRateLimiter()
    for i in range(2200):
        limiter.check(key=f"login:email:spray{i}@example.com", limit=5, window_seconds=0)
    # Periodic prune at check #2048 cleared >2,000 dead keys, keeping memory strictly bounded.
    limiter.check(key="login:email:real@example.com", limit=5, window_seconds=60)
    assert len(limiter._hits) < 200


def test_security_headers_and_request_id_sanitization():
    app = create_app()
    with TestClient(app) as tc:
        resp = tc.get("/api/v1/health", headers={"X-Request-ID": "valid_req-123.ok"})
        assert resp.status_code == 200
        assert resp.headers["X-Request-ID"] == "valid_req-123.ok"
        assert resp.headers["X-Content-Type-Options"] == "nosniff"
        assert resp.headers["X-Frame-Options"] == "DENY"
        assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
        assert resp.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"

        # Malicious CR/LF or oversized request IDs must be rejected and replaced.
        bad = tc.get("/api/v1/health", headers={"X-Request-ID": "bad id; drop logs!"})
        assert bad.status_code == 200
        assert bad.headers["X-Request-ID"].startswith("req_")


def test_production_mode_adds_hsts_header(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", "p" * 48)
    monkeypatch.setenv("COOKIE_SECURE", "true")
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:realpass@localhost:5432/draftiq")
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        app = create_app()
        with TestClient(app) as tc:
            resp = tc.get("/api/v1/health")
            assert resp.status_code == 200
            assert "max-age=" in resp.headers.get("Strict-Transport-Security", "")
    finally:
        get_settings.cache_clear()


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/v1/auth/me"),
        ("PATCH", "/api/v1/auth/me"),
        ("GET", "/api/v1/auth/admin/ping"),
        ("GET", "/api/v1/resumes"),
        ("POST", "/api/v1/resumes"),
        ("GET", f"/api/v1/resumes/{uuid4()}"),
        ("GET", f"/api/v1/resumes/{uuid4()}/preview"),
        ("GET", f"/api/v1/resumes/{uuid4()}/file"),
        ("DELETE", f"/api/v1/resumes/{uuid4()}"),
        ("GET", "/api/v1/skills"),
        ("POST", "/api/v1/job-descriptions/parse"),
        ("GET", "/api/v1/job-descriptions"),
        ("POST", "/api/v1/job-descriptions"),
        ("GET", "/api/v1/analysis-results"),
        ("POST", "/api/v1/analysis-results"),
        ("GET", f"/api/v1/analysis-results/{uuid4()}/roadmap"),
        ("GET", f"/api/v1/analysis-results/{uuid4()}/export"),
        ("GET", "/api/v1/recommendations"),
    ],
)
def test_protected_endpoints_reject_unauthenticated_requests(method: str, path: str):
    app = create_app()
    with TestClient(app) as tc:
        resp = tc.request(method, path)
        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == "UNAUTHENTICATED"


def test_validation_errors_never_echo_passwords():
    app = create_app()
    secret = "TooShort1!"
    with TestClient(app) as tc:
        resp = tc.post(
            "/api/v1/auth/register",
            json={"email": "not-an-email", "full_name": "A", "password": secret},
        )
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"
        assert secret not in resp.text


# --- Performance Budget Smoke Tests (no DB required) ---


def test_nlp_matching_roadmap_and_rate_limiter_performance_budgets():
    sample_resume_text = (
        "Jordan Taylor\njordan@example.com\n"
        "SKILLS\nPython, FastAPI, PostgreSQL, Docker, SQL, Git, Pytest\n"
        "EXPERIENCE\nSenior Backend Engineer (2021 - Present)\n"
        "Built distributed REST APIs with Python, FastAPI, and PostgreSQL.\n"
        "EDUCATION\nB.S. Computer Science, 2020\n"
    )
    sample_jd_text = (
        "Required:\n- 4+ years of Python and FastAPI\n- PostgreSQL and Docker\n"
        "- Kubernetes and Redis\nPreferred:\n- Terraform and CI/CD\n"
    )

    t0 = time.perf_counter()
    resume_data = extract_resume_structured_data(sample_resume_text)
    nlp_ms = (time.perf_counter() - t0) * 1000
    assert nlp_ms < 2500

    t1 = time.perf_counter()
    job_data = extract_job_structured_data(
        title="Backend Engineer",
        company="DraftIQ Test",
        raw_description=sample_jd_text,
    )
    jd_ms = (time.perf_counter() - t1) * 1000
    assert jd_ms < 1500

    t2 = time.perf_counter()
    match = score_resume_job_match(
        {
            "text": sample_resume_text,
            "technical_skills": resume_data["technical_skills"],
            "soft_skills": resume_data["soft_skills"],
            "experience_years": 5.0,
            "education": resume_data["education"],
            "projects": resume_data["projects"],
        },
        {
            "raw_description": sample_jd_text,
            "mandatory_skills": job_data["mandatory_skills"],
            "preferred_skills": job_data["preferred_skills"],
            "experience": job_data["experience"],
            "education": job_data["education"],
            "keywords": job_data["keywords"],
        },
        embedder=_StubEmbedder(),
    )
    match_ms = (time.perf_counter() - t2) * 1000
    assert match_ms < 500

    t3 = time.perf_counter()
    roadmap = generate_learning_roadmap(
        match["components"]["technical_skills"]["evidence"]["missing_skills"]
    )
    roadmap_ms = (time.perf_counter() - t3) * 1000
    assert roadmap_ms < 200
    assert roadmap["total_gaps"] >= 1

    limiter = InMemoryRateLimiter()
    t4 = time.perf_counter()
    for i in range(1000):
        limiter.check(key=f"perf:{i % 200}", limit=100, window_seconds=60)
    assert (time.perf_counter() - t4) * 1000 < 200


# --- PostgreSQL Constraint & Cascade Tests (requires TEST_DATABASE_URL) ---


def _new_user(email: str, **kwargs) -> User:
    return User(email=email, full_name="Constraint Tester", password_hash="argon2-stub", **kwargs)


def test_postgres_check_and_unique_constraints(pg_session: Session):
    # Invalid role check constraint
    pg_session.add(_new_user("role@example.com", role="superuser"))
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # Invalid theme check constraint
    pg_session.add(_new_user("theme@example.com", preferred_theme="sepia"))
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # Case-insensitive email uniqueness
    pg_session.add(_new_user("unique@example.com"))
    pg_session.commit()
    pg_session.add(_new_user("UNIQUE@example.com"))
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    user = pg_session.scalar(select(User).where(User.email == "unique@example.com"))
    assert user is not None

    # Negative file size rejected
    pg_session.add(
        Resume(
            user_id=user.id,
            original_filename="neg.pdf",
            storage_key=f"{uuid4().hex}.pdf",
            file_size_bytes=-1,
        )
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # Non-sample job description with null owner rejected
    pg_session.add(
        JobDescription(
            owner_user_id=None,
            is_sample=False,
            title="Orphan Job",
            raw_description="Should fail owner check constraint.",
        )
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # ResumeSkill confidence > 1.0 rejected and duplicate (resume_id, skill_id) rejected
    resume = Resume(
        user_id=user.id,
        original_filename="ok.pdf",
        storage_key=f"{uuid4().hex}.pdf",
        file_size_bytes=123,
    )
    skill = Skill(slug="python", name="Python", category="programming", aliases_json=[])
    pg_session.add_all([resume, skill])
    pg_session.commit()

    pg_session.add(
        ResumeSkill(resume_id=resume.id, skill_id=skill.id, confidence=Decimal("1.500"))
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    pg_session.add(
        ResumeSkill(resume_id=resume.id, skill_id=skill.id, confidence=Decimal("0.900"))
    )
    pg_session.commit()
    pg_session.add(
        ResumeSkill(resume_id=resume.id, skill_id=skill.id, confidence=Decimal("0.800"))
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # AnalysisResult score > 100 rejected
    job = JobDescription(
        owner_user_id=user.id,
        is_sample=False,
        title="Valid Job",
        raw_description="Python FastAPI backend engineering role.",
    )
    pg_session.add(job)
    pg_session.commit()

    pg_session.add(
        AnalysisResult(
            user_id=user.id,
            resume_id=resume.id,
            job_description_id=job.id,
            overall_score=Decimal("101.00"),
            skill_coverage_score=Decimal("80.00"),
            tfidf_score=Decimal("70.00"),
            semantic_score=Decimal("75.00"),
        )
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()


def test_user_delete_cascades_resources_and_nullifies_activity(pg_session: Session):
    user = _new_user("cascade@example.com")
    pg_session.add(user)
    pg_session.commit()
    uid = user.id

    resume = Resume(
        user_id=uid,
        original_filename="r.pdf",
        storage_key=f"{uuid4().hex}.pdf",
        file_size_bytes=10,
    )
    job = JobDescription(
        owner_user_id=uid,
        is_sample=False,
        title="Backend",
        raw_description="Python PostgreSQL API development role.",
    )
    pg_session.add_all([resume, job])
    pg_session.flush()
    ar = AnalysisResult(
        user_id=uid,
        resume_id=resume.id,
        job_description_id=job.id,
        overall_score=Decimal("75.00"),
        skill_coverage_score=Decimal("70.00"),
        tfidf_score=Decimal("60.00"),
        semantic_score=Decimal("80.00"),
    )
    act = UserActivity(
        user_id=uid,
        action="test.event",
        status_code=200,
        request_id="req_cascade",
    )
    pg_session.add_all([ar, act])
    pg_session.commit()
    act_id = act.id

    pg_session.delete(user)
    pg_session.commit()
    pg_session.expire_all()

    assert pg_session.scalars(select(Resume).where(Resume.user_id == uid)).all() == []
    assert pg_session.scalars(select(AnalysisResult).where(AnalysisResult.user_id == uid)).all() == []
    surviving_act = pg_session.get(UserActivity, act_id)
    assert surviving_act is not None
    assert surviving_act.user_id is None


# --- Full API End-to-End Integration Test (requires TEST_DATABASE_URL) ---


def test_full_api_journey_end_to_end(client: TestClient, pg_session: Session, tmp_path, monkeypatch):
    client.app.dependency_overrides[storage_dependency] = lambda: LocalStorageBackend(tmp_path)
    monkeypatch.setattr("app.ai.matcher.get_embedding_model", lambda *a, **kw: _StubEmbedder())

    try:
        # 1. Register
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": "e2e@example.com", "full_name": "E2E User", "password": "StrongPass!2026"},
        )
        assert reg.status_code == 201
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        # 2. Upload valid PDF
        up = client.post(
            "/api/v1/resumes/upload",
            headers=headers,
            files={"file": ("jordan.pdf", build_single_column_pdf(), "application/pdf")},
        )
        assert up.status_code == 201
        resume_id = up.json()["id"]

        # 3. Extract NLP
        nlp = client.post(f"/api/v1/resumes/{resume_id}/extract", headers=headers)
        assert nlp.status_code == 200

        # 4. Parse JD preview & reject extra mass-assignment field
        bad_parse = client.post(
            "/api/v1/job-descriptions/parse",
            headers=headers,
            json={
                "title": "Backend Engineer",
                "raw_description": "Required: Python, FastAPI, PostgreSQL, Docker, Kubernetes.",
                "is_sample": True,
            },
        )
        assert bad_parse.status_code == 422

        parsed = client.post(
            "/api/v1/job-descriptions/parse",
            headers=headers,
            json={
                "title": "Backend Engineer",
                "company": "DraftIQ E2E",
                "raw_description": "Required: Python, FastAPI, PostgreSQL, Docker, Kubernetes. Preferred: Redis.",
            },
        )
        assert parsed.status_code == 200

        # 5. Save reviewed JD
        saved_job = client.post(
            "/api/v1/job-descriptions",
            headers=headers,
            json={
                "title": "Backend Engineer",
                "company": "DraftIQ E2E",
                "raw_description": "Required: Python, FastAPI, PostgreSQL, Docker, Kubernetes. Preferred: Redis.",
                "mandatory_skills": parsed.json()["mandatory_skills"],
                "preferred_skills": parsed.json()["preferred_skills"],
            },
        )
        assert saved_job.status_code == 201
        job_id = saved_job.json()["id"]

        # 6. Run match analysis
        ar = client.post(
            "/api/v1/analysis-results",
            headers=headers,
            json={"resume_id": resume_id, "job_description_id": job_id},
        )
        assert ar.status_code == 201, ar.text
        analysis_id = ar.json()["id"]

        # 7. Fetch roadmap + export MD & JSON + reject invalid format
        rm = client.get(f"/api/v1/analysis-results/{analysis_id}/roadmap", headers=headers)
        assert rm.status_code == 200

        exp_md = client.get(f"/api/v1/analysis-results/{analysis_id}/export?format=md", headers=headers)
        assert exp_md.status_code == 200
        assert exp_md.headers.get("x-content-type-options") == "nosniff"
        assert "DraftIQ Analysis Report" in exp_md.text

        exp_json = client.get(f"/api/v1/analysis-results/{analysis_id}/export?format=json", headers=headers)
        assert exp_json.status_code == 200
        assert exp_json.json()["id"] == analysis_id

        exp_bad = client.get(f"/api/v1/analysis-results/{analysis_id}/export?format=exe", headers=headers)
        assert exp_bad.status_code == 422

        # 8. Delete analysis & resume -> verify activity audit log recorded analysis.delete
        assert client.delete(f"/api/v1/analysis-results/{analysis_id}", headers=headers).status_code == 204
        assert client.delete(f"/api/v1/resumes/{resume_id}", headers=headers).status_code == 204
        actions = {
            row.action for row in pg_session.scalars(select(UserActivity)).all()
        }
        assert "analysis.delete" in actions
        assert "resume.delete" in actions

        # 9. Malformed UUID returns clean 422
        assert client.get("/api/v1/resumes/not-a-uuid", headers=headers).status_code == 422

        # 10. Logout
        assert client.post("/api/v1/auth/logout", headers=CSRF_HEADERS).status_code == 204
    finally:
        client.app.dependency_overrides.pop(storage_dependency, None)


# --- Phase 13: Upload Safety, JWT/Log Hardening, Account Deletion, Retention & Pagination ---


def test_ocr_safe_render_dpi_caps_giant_page_bombs():
    from types import SimpleNamespace
    from app.ai.ocr_engine import _MAX_OCR_PIXELS, _safe_render_dpi

    normal_a4 = SimpleNamespace(rect=SimpleNamespace(width=595, height=842))
    assert _safe_render_dpi(normal_a4, 200) == 200

    bomb_page = SimpleNamespace(rect=SimpleNamespace(width=10_000, height=10_000))
    capped_dpi = _safe_render_dpi(bomb_page, 300)
    assert capped_dpi < 300
    px = ((10_000 / 72.0) * capped_dpi) ** 2
    assert px <= _MAX_OCR_PIXELS * 1.05 or capped_dpi == 72


def test_log_redaction_scrubs_raw_jwts_and_cloud_keys():
    from app.core.logging import redact_text

    fake_jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.abc123def456"
    raw = f"tok={fake_jwt} llm_api_key=sk-test-1234 s3_secret_access_key=awssecret999"
    cleaned = redact_text(raw)
    assert "abc123def456" not in cleaned
    assert "sk-test-1234" not in cleaned
    assert "awssecret999" not in cleaned


def test_production_config_rejects_placeholder_database_url():
    from app.core.config import Settings

    with pytest.raises(ValueError):
        Settings(
            app_env="production",
            jwt_secret_key="x" * 48,
            cookie_secure=True,
            database_url="postgresql+psycopg://draftiq_user:CHANGE_ME@localhost:5432/draftiq",
        ).validate_production_safety()


def test_account_deletion_removes_db_rows_and_private_pdf_files(
    client: TestClient, pg_session: Session, tmp_path
):
    store = LocalStorageBackend(tmp_path)
    client.app.dependency_overrides[storage_dependency] = lambda: store
    try:
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": "delme@example.com", "full_name": "Delete Me", "password": "StrongPass!2026"},
        )
        assert reg.status_code == 201
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        up = client.post(
            "/api/v1/resumes/upload",
            headers=headers,
            files={"file": ("cv.pdf", build_single_column_pdf(), "application/pdf")},
        )
        assert up.status_code == 201
        assert len(list(tmp_path.glob("*.pdf"))) == 1

        # Wrong password rejected
        wrong = client.request(
            "DELETE", "/api/v1/auth/me", headers=headers, json={"password": "WrongPassword!1"}
        )
        assert wrong.status_code == 401
        assert len(list(tmp_path.glob("*.pdf"))) == 1

        # Correct password deletes user, cascades DB rows, removes PDF from disk
        ok = client.request(
            "DELETE", "/api/v1/auth/me", headers=headers, json={"password": "StrongPass!2026"}
        )
        assert ok.status_code == 200
        assert ok.json()["deleted"] is True
        assert ok.json()["storage_files_deleted"] == 1
        assert list(tmp_path.glob("*.pdf")) == []
        assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    finally:
        client.app.dependency_overrides.pop(storage_dependency, None)


def test_retention_cleanup_endpoint_and_pagination_bounds(
    client: TestClient, pg_session: Session, tmp_path
):
    from datetime import datetime, timedelta, timezone
    from app.models.user import RefreshSession

    store = LocalStorageBackend(tmp_path)
    client.app.dependency_overrides[storage_dependency] = lambda: store
    try:
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": "ret@example.com", "full_name": "Ret User", "password": "StrongPass!2026"},
        )
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
        user = pg_session.scalar(select(User).where(User.email == "ret@example.com"))

        # Non-admin denied retention endpoint
        assert client.post("/api/v1/auth/admin/retention/cleanup", headers=headers).status_code == 403

        # Pagination validation rejects limit > 200
        assert client.get("/api/v1/resumes?limit=500", headers=headers).status_code == 422

        # Seed expired session, old activity, and stale failed resume + file
        old_ts = datetime.now(timezone.utc) - timedelta(days=120)
        stale_key = f"{uuid4().hex}.pdf"
        store.save(stale_key, b"%PDF-1.4\n")
        pg_session.add(
            RefreshSession(
                user_id=user.id,
                family_id=uuid4(),
                token_hash="a" * 64,
                expires_at=old_ts,
            )
        )
        pg_session.add(
            UserActivity(
                user_id=user.id,
                action="old.event",
                status_code=200,
                request_id="req_old",
                created_at=old_ts,
            )
        )
        pg_session.add(
            Resume(
                user_id=user.id,
                original_filename="failed.pdf",
                storage_key=stale_key,
                file_size_bytes=9,
                status="failed",
                updated_at=old_ts,
            )
        )
        user.role = "admin"
        pg_session.commit()

        cleaned = client.post("/api/v1/auth/admin/retention/cleanup", headers=headers)
        assert cleaned.status_code == 200
        data = cleaned.json()
        assert data["deleted_refresh_sessions"] >= 1
        assert data["deleted_activity_rows"] >= 1
        assert data["deleted_failed_resumes"] == 1
        assert data["deleted_storage_files"] == 1
        assert not store.exists(stale_key)
    finally:
        client.app.dependency_overrides.pop(storage_dependency, None)


# --- Phase 14: Deployment Safety & Error Monitoring Scrubbing ---


def test_production_config_requires_s3_credentials_when_storage_is_s3():
    from app.core.config import Settings

    with pytest.raises(ValueError, match="STORAGE_BACKEND=s3"):
        Settings(
            app_env="production",
            jwt_secret_key="x" * 48,
            cookie_secure=True,
            database_url="postgresql+psycopg://user:realpass@host/db?sslmode=require",
            storage_backend="s3",
            s3_bucket="",
        ).validate_production_safety()


def test_sentry_scrub_event_strips_pii_headers_and_redacts_secrets():
    from app.core.monitoring import scrub_event

    fake_jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.sig12345678"
    event = {
        "message": f"Failed with llm_api_key=sk-secret99 token={fake_jwt}",
        "request": {
            "data": {"password": "NeverSendThisPassword"},
            "cookies": {"draftiq_refresh": "tok_cookie_secret"},
            "headers": {
                "Authorization": f"Bearer {fake_jwt}",
                "Cookie": "draftiq_refresh=tok_cookie_secret",
                "User-Agent": "DraftIQ-Test",
            },
        },
        "exception": {
            "values": [{"value": "Bad DB database_url=postgresql+psycopg://u:p@h/db"}]
        },
    }
    scrubbed = scrub_event(event)
    assert "data" not in scrubbed["request"]
    assert "cookies" not in scrubbed["request"]
    assert scrubbed["request"]["headers"]["Authorization"] == "[REDACTED]"
    assert scrubbed["request"]["headers"]["Cookie"] == "[REDACTED]"
    assert scrubbed["request"]["headers"]["User-Agent"] == "DraftIQ-Test"
    assert "sk-secret99" not in scrubbed["message"]
    assert "sig12345678" not in scrubbed["message"]
    assert "u:p@h" not in scrubbed["exception"]["values"][0]["value"]


