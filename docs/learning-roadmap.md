# Skill-Gap Ranking & Learning Roadmap (Phase 9)

Generates an ordered, category-grouped, effort-estimated study roadmap from Phase 8's missing skills using **only live-verified official documentation links**. An optional LLM explanation hook exists but is **strictly OFF by default**.

---

## 1. Modules

| File | Responsibility |
| --- | --- |
| [curated_resources.json](../backend/app/ai/curated_resources.json) | `46` skill entries with topics, estimated hours, prerequisites, practice projects, and **official docs links verified HTTP `200` on `2026-12-27`**. |
| [learning_roadmap.py](../backend/app/ai/learning_roadmap.py) | Ranks `mandatory` strictly before `preferred`, applies prerequisite topological ordering (e.g., `Docker → Kubernetes`, `Python → FastAPI`, `SQL → PostgreSQL`, `JavaScript → TypeScript/React`), groups by category, adjusts effort modestly when a Phase 8 related skill exists, builds a capstone brief, and returns `resources: []` honestly for uncatalogued skills (**never invents URLs or courses**). |
| [llm_explainer.py](../backend/app/ai/llm_explainer.py) | Optional explanation wrapper (`LLM_EXPLANATION_ENABLED=false` by default). Always runs cleanly via deterministic summary without API keys or network calls. |

---

## 2. Link Verification Record (`2026-12-27`)

- Verified live via PowerShell `Invoke-WebRequest` (`HEAD` with `GET` fallback, max 5 redirects, 8s timeout):
  - **46 skill docs/guide URLs returned HTTP `200`** (across Python, MDN, FastAPI, PostgreSQL, SQLAlchemy, Alembic, Docker, Kubernetes, Redis, GitHub Actions, Pytest, Vitest, React, Next.js, Tailwind CSS, TypeScript, Node.js, spaCy, scikit-learn, PyTorch, SBERT, PyMuPDF, Tesseract, Git, AWS, GCP, Azure, Django, Flask, Spring Boot, .NET, C#, C, C++, R, Go, Rust, GraphQL, MongoDB, Jest, Java, RFC 7519).
  - **Intentionally omitted/replaced:**
    - `https://docs.aws.amazon.com/gettingstarted/` returned `404` → replaced with verified `https://docs.aws.amazon.com/` and `https://aws.amazon.com/getting-started/` (both `200`).
    - `https://spring.io/guides` returned `308` → replaced with verified `https://docs.spring.io/spring-boot/index.html` and `https://spring.io/guides/` (both `200`).
    - `https://dev.mysql.com/doc/refman/8.4/en/tutorial.html` returned `403` to automated checks → **omitted** rather than shipping an unverified link.
