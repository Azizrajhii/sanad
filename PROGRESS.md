# Progress

**Status:** v1.1 done. Sanad is light enough for Render's free plan, the code is public at https://github.com/Azizrajhii/sanad, and CI builds and smoke-tests the Docker image. **Not live yet:** the Render service has to be created in the dashboard (no `RENDER_API_KEY` was available). See "Needs Aziz".

## v1.1: fit a free 512 MB host (PROMPT-deploy.md)
- **Step 1, embeddings through the Gemini API.** `gemini-embedding-001` (768 dims, normalised), batched, with backoff on 429 and an SQLite cache by text hash. The demo index (118 chunks) is pre-computed and committed in `backend/data/index/`, so the server makes no API call at startup.
- **Step 2, lighter everything else.**
  - ChromaDB replaced by a NumPy index, and the reranker removed. torch, transformers, sentence-transformers and chromadb are gone.
  - `gemini-3.5-flash-lite` is the default chat model, with flash as the fallback.
  - The 6 suggested questions have pre-computed answers (`python -m app.scripts.build_suggested_cache`).
  - Uploads are limited to 5 MB and 20 pages.
  - One Uvicorn worker, listening on `$PORT` (default 10000).
- **Step 3, re-verified.**
  - pytest: 26 passed, 1 skipped (live test).
  - Playwright on the production build: desktop 3/3, mobile 2/2.
  - Eval and memory script re-run (numbers below).
  - Checked by hand: the 6 suggested questions, a live Derja question and a live unanswerable one all behaved correctly.
- **Step 4, GitHub.**
  - Secret scan of the whole history: clean.
  - Public repo `Azizrajhii/sanad` with MIT licence and a README with the hero GIF, live-demo badge placeholder, What it does / How it works / Results.
  - CI on every push: pytest, plus a Docker build run under a 512 MB limit.
- **Step 5, Render.** The Dockerfile is Render-ready (multi-stage, non-root, `$PORT`, `HEALTHCHECK`). `render.yaml` is a free-plan Blueprint in Frankfurt. DEPLOY.md has the click-by-click steps and the keep-alive setup. The rate-limit key was fixed so it can't be spoofed with `X-Forwarded-For`. The Hugging Face script and docs were removed.
- **Step 6.** Screenshots 04 (upload) and 07 (eval report) were retaken. The rest of the UI didn't change, so the GIF and the other screenshots stand.

## Numbers
| | v1.0 | v1.1 | Target |
|---|---|---|---|
| hit@6 | 100 % | **100 %** | ≥ 95 % |
| hit@1 | 100 % | 93.3 % | |
| Fact recall | 97.5 % | **97.5 %** | ≥ 90 % |
| Refusals | 5/5 | **5/5** | 5/5 |
| False refusals | 0/30 | **0/30** | 0 |
| Average answer time | 1.90 s | **0.87 s** | |
| Peak RSS (startup + ingestion + 30 chats + 1 upload, laptop) | not measured (torch + 2 models) | **125 MB** | < 380 MB |
| Container memory after a chat (CI, Linux, `--memory 512m`) | | **62.5 MiB** | |
| Cold start to `/api/health` OK | | **1.6 s** laptop · **2.7 s** CI at 0.5 CPU | < 20 s |
| Slowest suggested question (pre-computed) | | **1.9 s** | < 3 s |
| Docker image | not built | **553 MB** | small |

Details are in DECISIONS.md (v1.1 sections) and eval/report.md (before/after table).

## Known issues
- The real Render instance (0.1 CPU) hasn't been measured: cold start will be slower than in CI. Nothing heavy happens at boot, so it should stay well under 20 s.
- Gemini free tier: lite occasionally answers 429 within a minute (the fallback model takes over). The embedding API counts every text in a batch, so a 20-page upload can take up to a minute while the app backs off.
- Rate limits and upload sessions are in memory: they reset on restart, and there's one instance only.

## Needs Aziz
1. **Create the Render service** (about 10 minutes, no card): follow **DEPLOY.md → Render (free)**. In short: sign up with GitHub, then New, then Blueprint, pick `sanad`, paste `GEMINI_API_KEY`, then Apply. Alternatively, add `RENDER_API_KEY` to `.env` and ask me to do it through the API.
2. **Keep it awake:** create the cron-job.org job that calls `https://<service>.onrender.com/api/health` every 10 minutes (DEPLOY.md → Keep it awake).
3. **Paste the live URL** into the README badge (`README.md`, first lines: replace `coming soon` and the `#` link) and into `portfolio-assets/upwork-portfolio.md` (`[LIVE_DEMO_URL]`).
4. Optional: set `VITE_PORTFOLIO_URL` in Render's **Environment** to show a portfolio link in the footer. Upwork is already set.
5. Optional: if real traffic is expected, enable billing on the Google AI Studio project (the free tier is fine for a portfolio demo).
6. **Check this:** `PROMPT-portfolio.md` (with your email and LinkedIn URL) was committed by mistake in `51c02da` and is visible in the public repo's history. The prompt files are now untracked and ignored, but still on your disk. If you don't want those contacts in the history, the fix is a history rewrite and force-push (or make the repo private and re-create it). I didn't do that, because the rules forbid rewriting history.

## v2 ideas
- Accounts and multi-tenant workspaces (one index per company, admin uploads).
- OCR for scanned PDFs, plus Word/HTML sources.
- WhatsApp / Messenger channel on the same `/api/chat`.
- Admin dashboard: most-asked and unanswered questions (documentation gaps).
- 👍/👎 feedback buttons stored in SQLite, feeding the eval set.
- An "Explain how it works" panel showing the retrieved chunks and their scores (already sent as `retrieved`).
- Redis-backed rate limits and sessions to run several instances.
