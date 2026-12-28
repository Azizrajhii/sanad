# syntax=docker/dockerfile:1
# Sanad: one image, one URL. FastAPI serves the API and the built React app on $PORT (Render sets it; default 10000).
# Light by design for a 512 MB / 0.1 CPU host: no local model (embeddings and answers come from the Gemini API), and
# the demo index is pre-computed (backend/data/index), so start-up makes no API call.

# ---------- 1. build the frontend ----------
FROM node:22-slim AS web
WORKDIR /web/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ARG VITE_PORTFOLIO_URL=https://azizrajhii.github.io
ARG VITE_UPWORK_URL=https://www.upwork.com/freelancers/~0133b594276e5c594c
ENV VITE_PORTFOLIO_URL=$VITE_PORTFOLIO_URL VITE_UPWORK_URL=$VITE_UPWORK_URL
RUN npm run build

# ---------- 2. Python dependencies (installed into /install, copied into the runtime) ----------
FROM python:3.12-slim AS deps
COPY backend/requirements.txt /tmp/requirements.txt
# PyMuPDF 2.2 declares onnxruntime, networkx and pymupdf4llm (~70 MB) that text extraction never imports:
# install it without dependencies, then everything else normally.
RUN pip install --no-cache-dir --disable-pip-version-check --prefix=/install --no-deps $(grep '^pymupdf==' /tmp/requirements.txt) \
 && grep -v '^pymupdf==' /tmp/requirements.txt > /tmp/rest.txt \
 && pip install --no-cache-dir --disable-pip-version-check --prefix=/install -r /tmp/rest.txt

# ---------- 3. runtime ----------
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 \
    SANAD_DATA_DIR=/app/data \
    DEMO_DOCS_DIR=/app/demo-docs \
    STATIC_DIR=/app/backend/app/static \
    PORT=10000

COPY --from=deps /install /usr/local
RUN useradd --create-home --uid 1000 app && mkdir -p /app && chown app:app /app
WORKDIR /app
COPY --chown=app:app backend/app backend/app
COPY --chown=app:app backend/data data
COPY --chown=app:app demo-docs/*.pdf demo-docs/
COPY --chown=app:app --from=web /web/frontend/dist backend/app/static

USER app
# Pre-compiled bytecode: on 0.1 CPU, compiling the app at every cold start would cost seconds.
RUN python -m compileall -q backend/app

WORKDIR /app/backend
EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${PORT:-10000}/api/health', timeout=4)"
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1 --no-access-log"]
