# syntax=docker/dockerfile:1
# Sanad — one image, one URL: FastAPI serves the API and the built React app on port 7860 (Hugging Face Spaces default).

# ---------- 1. build the frontend ----------
FROM node:22-slim AS web
WORKDIR /web/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ARG VITE_PORTFOLIO_URL=#
ARG VITE_UPWORK_URL=#
ENV VITE_PORTFOLIO_URL=$VITE_PORTFOLIO_URL VITE_UPWORK_URL=$VITE_UPWORK_URL
RUN npm run build

# ---------- 2. Python runtime ----------
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/app/.cache/huggingface \
    SANAD_DATA_DIR=/app/data \
    DEMO_DOCS_DIR=/app/demo-docs \
    STATIC_DIR=/app/backend/app/static \
    TOKENIZERS_PARALLELISM=false

RUN useradd --create-home --uid 1000 user && mkdir -p /app && chown user:user /app
WORKDIR /app

COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt

# Everything below runs as the non-root user (uid 1000, as Hugging Face Spaces expects).
USER user

# Download the embedding model and the reranker at build time: no network needed at startup.
RUN python -c "from sentence_transformers import SentenceTransformer, CrossEncoder; \
SentenceTransformer('intfloat/multilingual-e5-small'); CrossEncoder('cross-encoder/mmarco-mMiniLMv2-L12-H384-v1')"

COPY --chown=user:user backend/app backend/app
COPY --chown=user:user demo-docs/*.pdf demo-docs/
COPY --chown=user:user --from=web /web/frontend/dist backend/app/static

# Pre-ingest the demo documents into the image so the first visitor gets an instant answer.
RUN cd backend && LLM_PROVIDER=fake python -m app.ingest /app/demo-docs

ENV HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
EXPOSE 7860
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${PORT:-7860}/api/health', timeout=4)"

WORKDIR /app/backend
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860} --proxy-headers --forwarded-allow-ips='*' --no-access-log"]
