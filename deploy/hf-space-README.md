---
title: DraftIQ API
emoji: "📄"
colorFrom: gray
colorTo: gray
sdk: docker
app_port: 7860
---

# DraftIQ Backend API (Hugging Face Space — Docker SDK)

Copy this file as `README.md` into the root of your Hugging Face Space repository along with the contents of `backend/` (`Dockerfile`, `.dockerignore`, `start.sh`, `requirements.txt`, `alembic.ini`, `alembic/`, `app/`).

Configure all environment variables under **Space Settings → Variables and secrets** (never commit secrets). See `docs/DEPLOYMENT.md` for the exact variable matrix.

- Health probe: `GET /api/v1/health`
- Readiness probe (PostgreSQL + Tesseract OCR): `GET /api/v1/health/ready`
- OpenAPI docs: `GET /docs`
