# Sanad v1.1 — make it fit a free 512 MB host and deploy it on Render

You are continuing work on **Sanad** in `D:\sanad` (read `README.md`, `PROGRESS.md` and `DECISIONS.md` first — everything from `PROMPT.md` is done and committed). Work autonomously; don't stop to ask. Record every decision in `DECISIONS.md`, keep `PROGRESS.md` current, commit after each step. Same rules as before: work only inside `D:\sanad`, never print or commit secrets, free tiers only.

## Why this change
Hugging Face now requires a paid PRO plan for Docker Spaces (`402 Payment Required`). The chosen free host is **Render's free web service: 512 MB RAM, 0.1 CPU** (Koyeb is closed to new accounts). Today the backend loads `sentence-transformers` + PyTorch + the e5 model locally, which alone uses most of 512 MB and is far too slow on 0.1 vCPU. The app must become light.

## Hard targets (measure them, don't guess)
- Backend peak memory (RSS of the server process) **< 380 MB** after startup + ingestion of the demo docs + 30 chat requests + 1 upload. Measure with `psutil` in a script `scripts/measure_memory.py` and write the numbers to `DECISIONS.md`.
- **No `torch`, no `sentence-transformers`, no `transformers`** in `requirements.txt` or the Docker image. Docker image as small as reasonably possible (python slim, no build tools in the final stage).
- Eval (`eval/run_eval.py`, 35 questions) stays at **hit@6 ≥ 95 %, fact recall ≥ 90 %, 5/5 refusals, 0 wrong refusals**. If it drops, iterate (chunk size, BM25/vector weights in RRF, top-k) until it's back, and report before/after in `eval/report.md`.
- Once the server is awake, clicking a suggested question answers in **< 3 s**; cold start of the container (process start → `/api/health` OK) **< 20 s**.

## Step 1 — Embeddings through the Gemini API
- Replace the local e5 embedder with **`gemini-embedding-001`** via the `google-genai` SDK (`client.models.embed_content`), behind the existing embedder interface. Use `task_type="RETRIEVAL_DOCUMENT"` for chunks and `"RETRIEVAL_QUERY"` for questions, and a reduced `output_dimensionality` (try 768; keep it if eval holds). Normalise vectors.
- Free-tier limits are roughly 100 requests/minute and 1,000/day: batch chunk embeddings (several texts per request), add retry with exponential backoff on 429, and **cache embeddings on disk keyed by text hash** so nothing is embedded twice.
- **Pre-compute the demo-docs index locally and commit it** (e.g. `backend/data/index/` with vectors as `.npy` + chunk metadata as JSON, or whatever store you keep). The deployed server must **not** call the embedding API at startup — it loads the committed index. Only user questions (1 embed call each) and uploads call the API at runtime.
- Before switching, check with a 3-line script that `gemini-embedding-001` works with the key in `.env`. If it returns 404/429 with quota 0, fall back to: the **same e5-small model exported to ONNX and int8-quantised, run with `onnxruntime`** (export once locally with `optimum`, commit the quantised model if < 150 MB or download it at Docker build time; `optimum`/`torch` must not be in the runtime image). Document which path you took and why.

## Step 2 — Lighten the rest
- If ChromaDB pushes memory over budget, replace it with a plain **NumPy in-memory index** (the corpus is a few hundred chunks; brute-force cosine is instant) persisted as `.npy` + JSON. Keep BM25 + RRF hybrid search.
- Remove the cross-encoder reranker if it's still there (it needs torch).
- Uploads ("Try your own PDF"): keep them, but limit to **20 pages / 5 MB**, embed in batches through the API, keep the 1-hour TTL and the per-IP rate limit; free memory when a session collection expires.
- Make **`gemini-3.5-flash-lite` the default chat model** and `gemini-3.5-flash` the fallback (env vars `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` already exist — change defaults and `.env.example`).
- **Answer cache for the 6 suggested questions:** generate their answers once locally with the real pipeline, commit them as `backend/data/suggested_answers.json` (answer text + sources, no secrets), and serve them instantly (still streamed with the typing effect) when the question matches exactly. Regenerate this file whenever docs, prompt or model change (add `python -m app.scripts.build_suggested_cache`).
- Uvicorn: 1 worker. Read the port from the `PORT` environment variable (Render sets it; default 10000). Keep `/api/health` light (no LLM or embedding call).

## Step 3 — Re-verify everything
- `pytest` green (update tests that relied on the local model; keep a fake embedder for unit tests).
- Re-run the eval and the memory script; update `eval/report.md`, `README.md` eval table and `portfolio-assets/upwork-portfolio.md` with the new numbers.
- Run the production build locally (FastAPI serving the built frontend) and the Playwright e2e tests (desktop + mobile).
- Manually check the 6 suggested questions + one Derja question + one unanswerable question.

## Step 4 — GitHub repo (Render deploys from it, and it's the "Code" link for the portfolio)
- Make sure `.gitignore` excludes `.env`, venvs, `node_modules`, caches, uploads, logs. Run a secret scan over the whole git history (`git log -p | Select-String "AIza|hf_"`); if any key was ever committed, stop deployment work, write it in **Needs Aziz** (rotate the key) and do not push.
- If the GitHub CLI `gh` is installed and authenticated (`gh auth status`), create a **public** repo `sanad` under the user's account and push `main`. Otherwise write the exact commands in `DEPLOY.md` and in **Needs Aziz**.
- Polish the repo for clients: README hero GIF at the top, live-demo badge placeholder, short "What it does / How it works / Results" sections, license MIT.

## Step 5 — Render deployment (free web service)
Koyeb is closed to new accounts (it is joining Mistral), so the host is **Render's free web service: 512 MB RAM, 0.1 CPU**, no card needed. It sleeps after 15 minutes without traffic and takes about a minute to wake; Aziz will add an external keep-alive ping, so the app must start fast and keep `/api/health` cheap.
- Make the `Dockerfile` Render-ready (multi-stage, frontend built in a Node stage, runtime `python:3.12-slim`, non-root user, listens on `$PORT` (Render sets it; default 10000), `HEALTHCHECK` on `/api/health`). Startup must be fast: load the committed index, no API calls at boot.
- Update `render.yaml` as a Blueprint: one `web` service, `runtime: docker`, `plan: free`, region `frankfurt`, `healthCheckPath: /api/health`, env vars `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-3.5-flash`, and `GEMINI_API_KEY` declared with `sync: false` (so it's entered in the dashboard, never committed). Also `VITE_UPWORK_URL=https://www.upwork.com/freelancers/~0133b594276e5c594c` as a build-time value if the frontend build reads it.
- If `RENDER_API_KEY` is in `.env`: create the service through the Render API from the GitHub repo (free plan, Docker, Frankfurt), set `GEMINI_API_KEY` as an env var through the API, trigger the deploy, wait for it, then verify the public URL: health OK, one suggested question answered with sources, one live question answered. Record the URL.
- Otherwise write **`DEPLOY.md` → "Render (free)"** with click-by-click steps (sign up with GitHub → New → Blueprint → pick the `sanad` repo → enter `GEMINI_API_KEY` → Apply → wait → open URL), plus a section **"Keep it awake"**: create a free job on cron-job.org that calls `https://<service>.onrender.com/api/health` every 10 minutes (one free service running all month fits inside Render's 750 free hours).
- Remove Koyeb from the docs.

## Step 6 — Wrap-up
- Retake screenshots 01–07 and the GIF only if the UI changed visibly.
- Final `PROGRESS.md`: new memory numbers, eval before/after, live URL (or what's missing), and the **Needs Aziz** list.
- Final commit (and push if the GitHub remote exists).

Start with Step 1 now.
