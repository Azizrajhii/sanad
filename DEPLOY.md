# Deploying Sanad (≈10 minutes)

Sanad ships as **one Docker image** (FastAPI serves the API and the React app on port 7860). The recommended host is a
**Hugging Face Space (Docker SDK, free CPU: 2 vCPU / 16 GB RAM)**. The image downloads both local models and pre-indexes
the demo PDFs at build time, so the first visitor gets an answer immediately.

## Option A — Hugging Face Spaces, one command (recommended)

1. **Create a write token**: https://huggingface.co/settings/tokens → *Create new token* → type **Write** → copy it.
2. **Add three lines to `D:\sanad\.env`** (the file is git-ignored; never commit it):
   ```
   HF_TOKEN=hf_xxxxxxxxxxxxxxxxx
   HF_SPACE=<your-hf-username>/sanad
   VITE_PORTFOLIO_URL=https://your-portfolio.example     # optional, footer link
   VITE_UPWORK_URL=https://www.upwork.com/freelancers/~... # optional, footer link
   ```
   (`GEMINI_API_KEY` is already there.)
3. **Push** from the repo root (PowerShell):
   ```powershell
   cd D:\sanad
   backend\.venv\Scripts\python.exe deploy\push_space.py
   ```
   The script creates the Space (Docker SDK) if needed, stores `GEMINI_API_KEY` as a **Space secret**, uploads only the
   files the build needs (tracked by git, so `.env` can never be uploaded), waits for the build (first build ≈ 8–12 min) and
   asks a test question to the live URL.
4. **Live URL**: `https://<your-hf-username>-sanad.hf.space` (also embedded at `https://huggingface.co/spaces/<user>/sanad`).
   Paste it in the README, `portfolio-assets/upwork-portfolio.md` and your portfolio site.

> Footer links are baked into the frontend at build time: the script stores `VITE_PORTFOLIO_URL` / `VITE_UPWORK_URL` as
> Space *variables*, which Hugging Face passes to the Docker build as build args.

## Option A' — Hugging Face Spaces, by hand (no script)

1. https://huggingface.co/new-space → name `sanad` → SDK **Docker** → template **Blank** → hardware **CPU basic (free)** → *Create*.
2. Space → **Settings → Variables and secrets → New secret**: `GEMINI_API_KEY` = your key.
3. Push the code:
   ```powershell
   cd D:\sanad
   git remote add space https://huggingface.co/spaces/<user>/sanad
   copy deploy\hf-space-README.md README.md   # the Space needs its YAML header in README.md
   git add README.md; git commit -m "chore: HF Space README"
   git push space main      # username = your HF username, password = the write token
   git reset --hard HEAD~1  # restore the project README locally (the Space keeps its own)
   ```
   (PDFs are small; if the push is refused for binary files, run `git lfs install` and `git lfs track "*.pdf"` first.)
4. Watch **Logs** on the Space page until it says `ready docs=4`, then open the App tab.

## Option B — Render (alternative)

`render.yaml` is a Render Blueprint: Dashboard → **New → Blueprint** → connect the GitHub repo → set `GEMINI_API_KEY` when
asked. Torch + the two local models need ~1.5 GB of RAM, so the free 512 MB instance is too small: use the **Starter**
plan. Render injects `PORT`; the container listens on it automatically.

## Option C — any Docker host / your own machine

```bash
docker build -t sanad .
docker run -p 7860:7860 -e GEMINI_API_KEY=your-key sanad
# open http://localhost:7860
```
Smoke test against the container: `cd frontend && BASE_URL=http://localhost:7860 npx playwright test`.

## Configuration reference

| Variable | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | — | Google AI Studio key (free tier works). Without it the app runs with an offline demo LLM. |
| `LLM_PROVIDER` | `gemini` if a key is set, else `fake` | `gemini` · `fake` (offline) · `openai` / `anthropic` (stubs, not implemented) |
| `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash` / `gemini-3.5-flash-lite` | The fallback is used when the main model is rate-limited or down. |
| `USE_RERANKER` | `1` | Cross-encoder reranking (+~0.6 s, best eval scores). `0` to disable. |
| `VITE_PORTFOLIO_URL`, `VITE_UPWORK_URL` | `#` | Footer links (build time). |

## Troubleshooting

- **"The AI model is rate-limited"**: the Gemini free tier has a per-minute quota; the app falls back to the lite model,
  and the visitor gets a *Retry* button. Wait a minute or use a paid key.
- **Space stuck in "Building"** for more than 20 minutes: open *Logs*; a restart (Settings → Factory reboot) usually fixes
  a stalled build.
- **404 "model no longer available"**: Google retires model names; set `GEMINI_MODEL` to a current Flash model.
