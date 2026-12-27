# DraftIQ Backend — Production Dockerfile (Google Cloud Run: 2 GiB RAM, non-root UID 1000, port 8080)
FROM python:3.12-slim

ARG PRELOAD_EMBEDDING_MODEL=true

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8080 \
    HOME=/home/user \
    HF_HOME=/home/user/.cache/huggingface \
    SENTENCE_TRANSFORMERS_HOME=/home/user/.cache/huggingface \
    PATH=/home/user/.local/bin:$PATH

# Install Tesseract OCR, PDF/image runtime libs, and curl for HEALTHCHECK
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libglib2.0-0 \
    libgl1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Non-root container user (UID 1000) for least-privilege runtime security
RUN useradd -m -u 1000 user \
    && mkdir -p /app /home/user/.cache/huggingface \
    && chown -R user:user /app /home/user

WORKDIR /app

# Install CPU-only PyTorch first to avoid multi-GB CUDA downloads
COPY --chown=user:user requirements.txt /app/requirements.txt
RUN pip install --upgrade pip \
    && pip install torch --index-url https://download.pytorch.org/whl/cpu \
    && pip install -r /app/requirements.txt \
    && python -m spacy download en_core_web_sm

# Copy backend code, Alembic migrations, and startup entrypoint
COPY --chown=user:user alembic.ini /app/alembic.ini
COPY --chown=user:user alembic /app/alembic
COPY --chown=user:user app /app/app
COPY --chown=user:user start.sh /app/start.sh
RUN chmod +x /app/start.sh && mkdir -p /app/storage && chown -R user:user /app/storage

USER user

# Pre-cache SentenceTransformer weights so cold starts skip runtime download
RUN if [ "$PRELOAD_EMBEDDING_MODEL" = "true" ]; then \
        python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')"; \
    fi

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT}/api/v1/health" || exit 1

CMD ["/app/start.sh"]
