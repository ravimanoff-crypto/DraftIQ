#!/bin/sh
set -e

echo "Running Alembic database migrations..."
alembic upgrade head

echo "Starting DraftIQ API on port ${PORT:-7860}..."
exec uvicorn app.main:app \
  --host 0.0.0.0 \
  --port "${PORT:-7860}" \
  --workers 1 \
  --proxy-headers \
  --forwarded-allow-ips="*"
