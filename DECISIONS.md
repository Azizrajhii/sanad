# Decisions log

Short, dated record of choices made while building Sanad unattended.

## Phase 1 — scaffolding (2026-12-11)
- **Torch CPU wheel** (`--extra-index-url https://download.pytorch.org/whl/cpu`): the app targets free CPU hosting; the CUDA wheel is ~2 GB for no benefit there.
- **Vite scaffold**: `npm create vite -- --template react-ts --no-interactive` produced the vanilla-TS template, so React 19 + `@vitejs/plugin-react` were wired by hand. TypeScript 7 (the version Vite ships now) with `strict: true`.
- **Tailwind v4** via `@tailwindcss/vite` (no config file needed); dark mode by `.dark` class.
- **Vite `envDir: '..'`**: one `.env` at the repo root. Vite only exposes `VITE_*` variables, so `GEMINI_API_KEY` never reaches the browser bundle.
- **Dev proxy** `/api → 127.0.0.1:8000`, and in production FastAPI serves the built app: same origin everywhere, so **no CORS middleware at all** (strictest same-origin policy).
- **LLM selection**: `LLM_PROVIDER` defaults to `gemini` when `GEMINI_API_KEY` is set, otherwise `fake` (deterministic offline answers), so the app always starts.
- Docker is not installed on this machine: Dockerfile is written and reviewed, not built locally.

## Phase 3 — ingestion
- **Chunks never cross a page or a section heading.** Citations are page-level, so a chunk spanning two pages would make the page number ambiguous and the highlight incomplete. Short sections therefore give chunks smaller than the 300–500-token target; long sections are split at sentence boundaries at ~420 estimated tokens with ~15 % sentence overlap.
- Header/footer bands (top/bottom 5.5 % of the page) are skipped so "Page 3/8 — Document fictif" never pollutes chunks.
- Headings: a line is a heading if it is short and either larger than the page's median font size or fully bold.
- Each chunk is embedded as `passage: {doc title} — {section heading}\n{text}` so the section context helps retrieval; the stored/displayed text is the plain paragraph text.
- **BM25 persistence**: Chroma persists the chunk texts and metadata; the BM25 index is rebuilt from them in memory at startup (milliseconds for this corpus). One source of truth, nothing to keep in sync.
- Uploaded PDFs go to an **in-memory Chroma client** (`EphemeralClient`) per session, so they disappear on restart by construction; a background task removes sessions older than 1 hour, and the upload folder is wiped at startup.
